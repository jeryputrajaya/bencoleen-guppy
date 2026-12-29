-- Bencoleen Guppy — stock allocation + private payment settings
-- Run after 0001_init.sql in the Supabase SQL editor (or via `supabase db push`).
--
-- What changes here:
--   1. batches gain sold_count, so ready stock is tracked per batch and
--      create_order() decrements it atomically (oldest batch first).
--   2. create_order() gains discount/coupon/payment/note parameters and
--      refuses orders that exceed ready stock. Ready stock for a product is
--      sum(initial_count - dead_count - sold_count) over batches that are
--      active, not sold out, and at least 90 days old
--      (birth_date <= current_date - 90).
--   3. Bank / QRIS / e-wallet details move OUT of the publicly readable
--      public.settings table into public.private_settings (admin-only RLS).
--      Buyers only receive them from get_payment_instructions(), and only
--      after an order exists matching the invoice number + customer phone
--      they supply. The old columns are dropped from public.settings, so
--      the anon key can no longer read payment destinations at all.
--
-- The statements below are written to be safely re-runnable where that is
-- reasonable (IF NOT EXISTS / IF EXISTS / guarded DO blocks).

-- ------------------------------------------------------------ 1. batch stock
alter table public.batches
  add column if not exists sold_count integer not null default 0
    check (sold_count >= 0);

-- Named constraints, added only when missing (ADD CONSTRAINT has no
-- IF NOT EXISTS form). Existing rows satisfy the second check because
-- sold_count starts at 0 and 0001 already enforces dead_count <= initial_count.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'batches_sold_count_nonnegative'
      and conrelid = 'public.batches'::regclass
  ) then
    alter table public.batches
      add constraint batches_sold_count_nonnegative check (sold_count >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'batches_dead_sold_le_initial'
      and conrelid = 'public.batches'::regclass
  ) then
    alter table public.batches
      add constraint batches_dead_sold_le_initial
        check (dead_count + sold_count <= initial_count);
  end if;
end;
$$;

comment on column public.batches.sold_count is
  'Fish from this batch already allocated to orders. Ready stock per batch = '
  'initial_count - dead_count - sold_count (batch must also be active, not '
  'is_sold, and at least 90 days old).';

-- ------------------------------------------------------- 2. extra order fields
-- coupon/note are set by create_order(); courier/resi/paid_at/account and
-- proof_url (payment-proof image URL/data) are filled in later by the admin
-- or the buyer flow. All are added only when missing.
alter table public.orders
  add column if not exists coupon    text not null default '',
  add column if not exists note      text not null default '',
  add column if not exists courier   text not null default '',
  add column if not exists resi      text not null default '',
  add column if not exists paid_at   date,
  add column if not exists account   text not null default '',
  add column if not exists proof_url text;

comment on column public.orders.proof_url is
  'Payment proof image URL (or data URL) uploaded for this order.';

-- ------------------------------------------------- 3. create_order, stock-aware
-- Drop the 0001 signature; the new one keeps the same first six parameters
-- and adds defaulted ones, so existing 6-argument calls keep working.
drop function if exists public.create_order(text, text, text, text, bigint, jsonb);

-- The client still never sets prices or totals: unit prices come from
-- public.products, and total = max(0, subtotal + shipping - discount) with
-- discount validated against subtotal + shipping. Duplicate product entries
-- in p_items are merged before stock is checked. Candidate batch rows are
-- locked FOR UPDATE (oldest birth_date first) and sold_count is increased
-- oldest-first, all inside this function's transaction, so concurrent
-- checkouts cannot oversell and any failure rolls the allocation back.
-- Public callers may only create orders as 'Belum bayar' or 'COD'; the other
-- payment_status values ('Menunggu verifikasi', 'Lunas', 'Gagal') are set by
-- admins afterwards.
create or replace function public.create_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_address text,
  p_shipping_name text,
  p_shipping_fee_idr bigint,
  p_items jsonb,  -- [{"product_id": uuid, "quantity": int}, ...]
  p_discount_idr bigint default 0,
  p_coupon text default '',
  p_payment_method text default null,
  p_payment_status text default 'Belum bayar',
  p_note text default ''
)
returns public.orders
language plpgsql security definer set search_path = public
as $$
declare
  v_order public.orders;
  v_subtotal bigint := 0;
  v_shipping bigint := coalesce(p_shipping_fee_idr, 0);
  v_discount bigint := coalesce(p_discount_idr, 0);
  v_payment_status text := coalesce(nullif(trim(p_payment_status), ''), 'Belum bayar');
  v_item jsonb;
  v_line record;
  v_product public.products;
  v_batch record;
  v_qty integer;
  v_available bigint;
  v_remaining integer;
  v_take integer;
begin
  if p_customer_name is null or char_length(trim(p_customer_name)) = 0 then
    raise exception 'customer name is required';
  end if;
  if p_customer_phone is null
     or char_length(trim(p_customer_phone)) < 6
     or char_length(trim(p_customer_phone)) > 32 then
    raise exception 'valid customer phone is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'items must be a non-empty array of at most 50 entries';
  end if;
  if v_shipping < 0 then
    raise exception 'shipping fee cannot be negative';
  end if;
  if v_discount < 0 then
    raise exception 'discount cannot be negative';
  end if;
  if v_payment_status not in ('Belum bayar', 'COD') then
    raise exception 'invalid payment status';
  end if;

  -- Validate every raw entry before merging duplicates.
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    if v_item ->> 'product_id' is null or v_item ->> 'quantity' is null then
      raise exception 'each item needs product_id and quantity';
    end if;
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty < 1 or v_qty > 1000 then
      raise exception 'invalid quantity';
    end if;
  end loop;

  insert into public.orders (
    invoice_no, customer_name, customer_phone, customer_address,
    shipping_name, shipping_fee_idr, discount_idr, coupon, note,
    payment_method, payment_status
  ) values (
    'INV-' || to_char(now(), 'YYMMDD') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    trim(p_customer_name), trim(p_customer_phone),
    coalesce(p_customer_address, ''), coalesce(p_shipping_name, ''),
    v_shipping, v_discount,
    coalesce(trim(p_coupon), ''), coalesce(p_note, ''),
    nullif(trim(coalesce(p_payment_method, '')), ''), v_payment_status
  ) returning * into v_order;

  -- Merged lines, processed in product_id order so concurrent orders lock
  -- batches in a consistent order and do not deadlock each other.
  for v_line in
    select (elem ->> 'product_id')::uuid as product_id,
           sum((elem ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by (elem ->> 'product_id')::uuid
    order by (elem ->> 'product_id')::uuid
  loop
    if v_line.quantity < 1 or v_line.quantity > 1000 then
      raise exception 'invalid quantity';
    end if;

    select * into v_product from public.products
      where id = v_line.product_id and is_active
      for share;
    if not found then
      raise exception 'product not found or inactive';
    end if;

    -- Lock every ready-stock candidate batch for this product, oldest first.
    perform b.id
    from public.batches b
    where b.product_id = v_line.product_id
      and b.is_active
      and not b.is_sold
      and b.birth_date <= current_date - 90
      and b.initial_count - b.dead_count - b.sold_count > 0
    order by b.birth_date asc, b.id asc
    for update;

    select coalesce(sum(b.initial_count - b.dead_count - b.sold_count), 0)
      into v_available
    from public.batches b
    where b.product_id = v_line.product_id
      and b.is_active
      and not b.is_sold
      and b.birth_date <= current_date - 90;

    if v_available < v_line.quantity then
      raise exception 'insufficient stock for product %', v_product.name;
    end if;

    -- Allocate oldest-first by increasing sold_count on the locked rows.
    v_remaining := v_line.quantity;
    for v_batch in
      select b.id,
             b.initial_count - b.dead_count - b.sold_count as available
      from public.batches b
      where b.product_id = v_line.product_id
        and b.is_active
        and not b.is_sold
        and b.birth_date <= current_date - 90
        and b.initial_count - b.dead_count - b.sold_count > 0
      order by b.birth_date asc, b.id asc
    loop
      exit when v_remaining = 0;
      v_take := least(v_batch.available, v_remaining);
      update public.batches
        set sold_count = sold_count + v_take
        where id = v_batch.id;
      v_remaining := v_remaining - v_take;
    end loop;

    if v_remaining > 0 then
      -- Defensive: unreachable while the rows above stay locked, but never
      -- silently sell fish that were not allocated.
      raise exception 'insufficient stock for product %', v_product.name;
    end if;

    insert into public.order_items (
      order_id, product_id, product_name, quantity, unit_price_idr, unit_cost_idr
    ) values (
      v_order.id, v_product.id, v_product.name, v_line.quantity,
      v_product.price_idr, v_product.cost_idr
    );
    v_subtotal := v_subtotal + v_product.price_idr * v_line.quantity;
  end loop;

  if v_discount > v_subtotal + v_shipping then
    raise exception 'discount exceeds subtotal plus shipping';
  end if;

  update public.orders
    set subtotal_idr = v_subtotal,
        total_idr = greatest(0, v_subtotal + v_shipping - v_discount)
    where id = v_order.id
    returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.create_order(
  text, text, text, text, bigint, jsonb, bigint, text, text, text, text
) from public;
grant execute on function public.create_order(
  text, text, text, text, bigint, jsonb, bigint, text, text, text, text
) to anon, authenticated;

-- ------------------------------------------- 4. private payment settings
-- Bank accounts, the QRIS image and e-wallet numbers are payment
-- destinations: they must not sit in public.settings, which has a public
-- read policy. They live here instead, readable/writable by admins only,
-- and reach a buyer solely through get_payment_instructions() below once
-- their order exists.
create table if not exists public.private_settings (
  id integer primary key check (id = 1),
  banks jsonb not null default '[]'::jsonb,
  qris_url text,
  ewallets jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.private_settings is
  'Private payment destinations (banks, QRIS, e-wallets). Admin-only via RLS; '
  'buyers receive these only from get_payment_instructions() after ordering. '
  'Never add a public read policy here.';

-- Copy the current values out of public.settings before its columns are
-- dropped. Dynamic SQL because on a re-run those columns no longer exist.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'settings'
      and column_name = 'banks'
  ) then
    execute $copy$
      insert into public.private_settings (id, banks, qris_url, ewallets)
      select 1, banks, qris_url, ewallets
      from public.settings
      where id = 1
      on conflict (id) do nothing
    $copy$;
  end if;
end;
$$;

-- Guarantee the singleton row exists even if settings had no row to copy.
insert into public.private_settings (id) values (1)
on conflict (id) do nothing;

drop trigger if exists private_settings_set_updated_at on public.private_settings;
create trigger private_settings_set_updated_at
  before update on public.private_settings
  for each row execute function public.set_updated_at();

alter table public.private_settings enable row level security;

drop policy if exists private_settings_admin_all on public.private_settings;
create policy private_settings_admin_all on public.private_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Defence in depth on top of RLS: anon gets no table privileges at all;
-- authenticated users still need is_admin() to pass the policy above.
revoke all on table public.private_settings from public, anon;
grant select, insert, update, delete on table public.private_settings
  to authenticated;

-- Now remove the payment destinations from the publicly readable table.
-- public.settings keeps only shop display info (name, WhatsApp, shipping
-- options, coupons, ...), which is safe under its public read policy.
alter table public.settings
  drop column if exists banks,
  drop column if exists qris_url,
  drop column if exists ewallets;

-- Reveal payment instructions only to someone who can name an existing
-- order's invoice number AND the phone number on that order. Anything else
-- gets the same 'order not found' error, so this cannot be used to probe
-- which invoice numbers exist.
create or replace function public.get_payment_instructions(
  p_invoice_no text,
  p_customer_phone text
)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_result jsonb;
begin
  if p_invoice_no is null or trim(p_invoice_no) = ''
     or p_customer_phone is null or trim(p_customer_phone) = '' then
    raise exception 'order not found';
  end if;

  if not exists (
    select 1 from public.orders
    where invoice_no = trim(p_invoice_no)
      and customer_phone = trim(p_customer_phone)
  ) then
    raise exception 'order not found';
  end if;

  select jsonb_build_object(
           'banks', coalesce(banks, '[]'::jsonb),
           'qris_url', qris_url,
           'ewallets', coalesce(ewallets, '[]'::jsonb)
         )
    into v_result
  from public.private_settings
  where id = 1;

  return coalesce(
    v_result,
    jsonb_build_object(
      'banks', '[]'::jsonb,
      'qris_url', null,
      'ewallets', '[]'::jsonb
    )
  );
end;
$$;

comment on function public.get_payment_instructions(text, text) is
  'Returns {banks, qris_url, ewallets} from private_settings only when an '
  'order matches the given invoice number and customer phone.';

revoke all on function public.get_payment_instructions(text, text) from public;
grant execute on function public.get_payment_instructions(text, text)
  to anon, authenticated;

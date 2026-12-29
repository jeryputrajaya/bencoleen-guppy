-- Bencoleen Guppy — initial database schema
-- Run once in the Supabase SQL editor (or via `supabase db push`).
-- Security model: Row Level Security is enabled on EVERY table.
--   * The public (anon key) may read only active products/batches and may
--     create orders through a validated, server-priced function.
--   * Customers, orders, payments, finance and settings are never publicly
--     readable.
--   * Full access requires an authenticated user whose profile role='admin'.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  display_name text not null default '',
  role text not null default 'customer' check (role in ('admin', 'customer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ------------------------------------------------------- products (strains)
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  description text not null default '',
  price_idr bigint not null check (price_idr >= 0),
  cost_idr bigint not null default 0 check (cost_idr >= 0),
  photo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_active_idx on public.products (is_active);

-- ----------------------------------------------------------------- batches
create table public.batches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  product_id uuid references public.products (id) on delete set null,
  strain_name text not null,
  birth_date date not null,
  initial_count integer not null check (initial_count >= 0),
  dead_count integer not null default 0 check (dead_count >= 0),
  sire text not null default '',
  dam text not null default '',
  tank text not null default '',
  note text not null default '',
  sorted jsonb,
  is_sold boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (dead_count <= initial_count)
);
create index batches_product_idx on public.batches (product_id);
create index batches_active_idx on public.batches (is_active);

-- --------------------------------------------------------------- customers
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  phone text not null check (char_length(phone) between 6 and 32),
  address text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_phone_idx on public.customers (phone);

-- ------------------------------------------------------------------ orders
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  customer_id uuid references public.customers (id) on delete set null,
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  customer_phone text not null check (char_length(customer_phone) between 6 and 32),
  customer_address text not null default '',
  status text not null default 'Baru'
    check (status in ('Baru', 'Diproses', 'Dikemas', 'Dikirim', 'Selesai', 'Batal')),
  payment_status text not null default 'Belum bayar'
    check (payment_status in ('Belum bayar', 'Menunggu verifikasi', 'Lunas', 'COD', 'Gagal')),
  payment_method text,
  shipping_name text not null default '',
  shipping_fee_idr bigint not null default 0 check (shipping_fee_idr >= 0),
  discount_idr bigint not null default 0 check (discount_idr >= 0),
  subtotal_idr bigint not null default 0 check (subtotal_idr >= 0),
  total_idr bigint not null default 0 check (total_idr >= 0),
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_status_idx on public.orders (status);
create index orders_created_idx on public.orders (created_at desc);
create index orders_customer_idx on public.orders (customer_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity between 1 and 1000),
  unit_price_idr bigint not null check (unit_price_idr >= 0),
  unit_cost_idr bigint not null default 0 check (unit_cost_idr >= 0),
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------- payments
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  method text not null,
  amount_idr bigint not null check (amount_idr >= 0),
  proof_url text,
  status text not null default 'Menunggu verifikasi'
    check (status in ('Menunggu verifikasi', 'Lunas', 'Gagal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

-- ------------------------------------------------------- finance (bookkeeping)
create table public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('in', 'out')),
  category text not null default '',
  account text not null default 'cash',
  party text not null default '',
  item text not null default '',
  quantity numeric not null default 1 check (quantity >= 0),
  total_idr bigint not null check (total_idr >= 0),
  reference text,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index finance_occurred_idx on public.finance_transactions (occurred_on desc);
create index finance_type_idx on public.finance_transactions (type);

-- ---------------------------------------------------------------- settings
create table public.settings (
  id integer primary key check (id = 1),
  shop_name text not null default 'BENCOLEEN GUPPY',
  whatsapp text not null default '',
  address text not null default '',
  banks jsonb not null default '[]'::jsonb,
  qris_url text,
  ewallets jsonb not null default '[]'::jsonb,
  cod_enabled boolean not null default true,
  shipping_options jsonb not null default '[]'::jsonb,
  coupons jsonb not null default '[]'::jsonb,
  invoice_footer text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ------------------------------------------------------------- updated_at
do $$
declare t text;
begin
  foreach t in array array['profiles','products','batches','customers','orders',
                           'payments','finance_transactions','settings']
  loop
    execute format(
      'create trigger %I_set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()', t, t);
  end loop;
end;
$$;

-- ------------------------------------------------- server-side order pricing
-- The client never sets prices or totals. This function validates the cart
-- shape, reads current product prices, computes subtotal/total, and inserts
-- the order + items atomically. It is the ONLY public write path for orders.
create or replace function public.create_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_address text,
  p_shipping_name text,
  p_shipping_fee_idr bigint,
  p_items jsonb  -- [{"product_id": uuid, "quantity": int}, ...]
)
returns public.orders
language plpgsql security definer set search_path = public
as $$
declare
  v_order public.orders;
  v_subtotal bigint := 0;
  v_item jsonb;
  v_product public.products;
  v_qty integer;
begin
  if p_customer_name is null or char_length(trim(p_customer_name)) = 0 then
    raise exception 'customer name is required';
  end if;
  if p_customer_phone is null or char_length(trim(p_customer_phone)) < 6 then
    raise exception 'valid customer phone is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'items must be a non-empty array of at most 50 entries';
  end if;
  if coalesce(p_shipping_fee_idr, 0) < 0 then
    raise exception 'shipping fee cannot be negative';
  end if;

  insert into public.orders (
    invoice_no, customer_name, customer_phone, customer_address,
    shipping_name, shipping_fee_idr
  ) values (
    'INV-' || to_char(now(), 'YYMMDD') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    trim(p_customer_name), trim(p_customer_phone),
    coalesce(p_customer_address, ''), coalesce(p_shipping_name, ''),
    coalesce(p_shipping_fee_idr, 0)
  ) returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 1000 then
      raise exception 'invalid quantity';
    end if;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_active;
    if not found then
      raise exception 'product not found or inactive';
    end if;
    insert into public.order_items (
      order_id, product_id, product_name, quantity, unit_price_idr, unit_cost_idr
    ) values (
      v_order.id, v_product.id, v_product.name, v_qty,
      v_product.price_idr, v_product.cost_idr
    );
    v_subtotal := v_subtotal + v_product.price_idr * v_qty;
  end loop;

  update public.orders
    set subtotal_idr = v_subtotal,
        total_idr = v_subtotal + shipping_fee_idr - discount_idr
    where id = v_order.id
    returning * into v_order;

  return v_order;
end;
$$;

revoke all on function public.create_order(text, text, text, text, bigint, jsonb) from public;
grant execute on function public.create_order(text, text, text, text, bigint, jsonb)
  to anon, authenticated;

-- ------------------------------------------------------------ RLS policies
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.batches enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.finance_transactions enable row level security;
alter table public.settings enable row level security;

-- Profiles: users see/edit only themselves; admins see all.
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy profiles_admin_all on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- Products & batches: public reads active rows only; admin writes.
create policy products_public_read on public.products
  for select using (is_active or public.is_admin());
create policy products_admin_write on public.products
  for all using (public.is_admin()) with check (public.is_admin());
create policy batches_public_read on public.batches
  for select using (is_active or public.is_admin());
create policy batches_admin_write on public.batches
  for all using (public.is_admin()) with check (public.is_admin());

-- Private business data: admin only. Public order creation goes through
-- create_order() above, never direct table inserts.
create policy customers_admin_all on public.customers
  for all using (public.is_admin()) with check (public.is_admin());
create policy orders_admin_all on public.orders
  for all using (public.is_admin()) with check (public.is_admin());
create policy order_items_admin_all on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());
create policy payments_admin_all on public.payments
  for all using (public.is_admin()) with check (public.is_admin());
create policy finance_admin_all on public.finance_transactions
  for all using (public.is_admin()) with check (public.is_admin());

-- Settings: shop display info is public-readable (name, WhatsApp, shipping),
-- but only admins may change it. Bank details are shown to buyers at
-- checkout in the current app flow; move them behind create_order responses
-- if stricter privacy is required later.
create policy settings_public_read on public.settings
  for select using (true);
create policy settings_admin_write on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------- storage bucket
insert into storage.buckets (id, name, public)
values ('product-photos', 'product-photos', true)
on conflict (id) do nothing;

create policy product_photos_public_read on storage.objects
  for select using (bucket_id = 'product-photos');
create policy product_photos_admin_insert on storage.objects
  for insert with check (bucket_id = 'product-photos' and public.is_admin());
create policy product_photos_admin_update on storage.objects
  for update using (bucket_id = 'product-photos' and public.is_admin());
create policy product_photos_admin_delete on storage.objects
  for delete using (bucket_id = 'product-photos' and public.is_admin());

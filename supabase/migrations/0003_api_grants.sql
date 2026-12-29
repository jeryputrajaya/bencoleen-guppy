-- Bencoleen Guppy: Data API grants.
-- RLS policies decide which rows are visible; these grants decide which
-- tables the anon/authenticated API roles may touch at all. Without them
-- PostgREST returns permission errors even when a policy would allow a row
-- (this blocked the admin profile check after a successful sign-in).

grant select on table public.products to anon, authenticated;
grant select on table public.batches to anon, authenticated;
grant select on table public.settings to anon, authenticated;

grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.batches to authenticated;
grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.orders to authenticated;
grant select, insert, update, delete on table public.order_items to authenticated;
grant select, insert, update, delete on table public.payments to authenticated;
grant select, insert, update, delete on table public.finance_transactions to authenticated;
grant select, update on table public.settings to authenticated;

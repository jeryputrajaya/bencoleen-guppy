# Supabase Setup Guide

This app runs in two modes:

- **Local/demo mode (default):** no env vars set. All data lives in the
  browser's localStorage. Nothing to configure; the demo keeps working.
- **Supabase mode:** data lives in Postgres with Row Level Security (RLS).
  Customers can browse active products and place orders; only an admin
  account can read orders, customers, payments, and finance data.

## 1. Create the Supabase project

1. Go to https://supabase.com and sign in.
2. Click **New project**, choose a name (e.g. `bencoleen-guppy`), set a
   strong database password, and pick the region closest to Indonesia
   (Singapore).
3. Wait for provisioning to finish.

## 2. Run the migration

1. Open **SQL Editor** in the left sidebar.
2. Paste the full contents of `supabase/migrations/0001_init.sql`, click
   **Run**, then do the same with
   `supabase/migrations/0002_stock_and_private_settings.sql` (in order).
3. Together they create all tables, indexes, triggers, RLS policies, the
   server-priced `create_order` function with atomic stock decrement,
   private payment settings, and the `product-photos` storage bucket.

## 3. Create the admin user

1. Open **Authentication > Users** and click **Add user**. Use the shop
   owner's email and a strong password. Enable auto-confirm.
2. Open **SQL Editor** and promote that user to admin:

   ```sql
   insert into public.profiles (id, email, display_name, role)
   select id, email, 'Shop Owner', 'admin'
   from auth.users
   where email = 'owner@example.com'
   on conflict (id) do update set role = 'admin';
   ```

3. Only users with `role = 'admin'` in `profiles` can read or change
   private business data. Never share this account.

## 4. Configure the frontend

1. In **Project Settings > API**, copy the **Project URL** and the
   **anon public** key.
2. Copy `.env.example` to `.env.local` and fill both values:

   ```bash
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```

3. Restart `npm run dev`. The app now loads catalog/settings from Supabase,
   checkout creates server-priced orders, and the seller tab signs in with
   the admin email + password from step 3 (not the local `admin` user).

> The anon key is safe to publish because RLS decides what it may access.
> The **service_role** key bypasses RLS: never put it in frontend code,
> env vars prefixed with `VITE_`, or Git.

## 5. Seed products

Add strains in **Table Editor > products** (name, code, price_idr, cost_idr,
is_active = true), or insert via SQL. Upload photos to the `product-photos`
bucket in **Storage** and paste the public URL into `photo_url`.

## 6. Deploy

Set the same two env vars in your host (Vercel/Netlify/GitHub Pages build
secrets), then build as usual:

```bash
npm run build
```

## Security checklist

- RLS is enabled on every table; verify in **Authentication > Policies**.
- Public reads are limited to active products/batches and shop settings.
- Orders can only be created through `create_order`, which recomputes
  prices and totals server-side; client totals are never trusted.
- Product photos are publicly readable; only admins can upload or delete.
- Back up regularly: **Database > Backups** (daily on paid plans), or
  export with `pg_dump` using the connection string from Project Settings.

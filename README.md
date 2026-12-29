# Bencoleen Guppy

[![CI](https://github.com/jeryputrajaya/bencoleen-guppy/actions/workflows/ci.yml/badge.svg)](https://github.com/jeryputrajaya/bencoleen-guppy/actions/workflows/ci.yml)

A web application for a real small business: a guppy breeder in Bengkulu,
Indonesia. It combines a customer storefront with a full admin panel for
catalog, birth batches, orders, payments, and bookkeeping, so the whole
operation runs from one place.

**Live demo:** https://jeryputrajaya.github.io/bencoleen-guppy/

The interface is **bilingual (Indonesian/English)** with a visible ID/EN
toggle. Indonesian is the default because customers are Indonesian; English
is one tap away, and `?lang=en` opens the English version directly for
portfolio visitors. The choice is remembered between visits.

## Features

### Customer storefront

- Strain catalog with 3D tilt cards, favorites, search, filters, and price sorting
- Cart and checkout with shipping options, discount coupons, and payment methods
- Payment instructions with proof-of-payment upload (QRIS, bank transfer, COD)
- Order status tracking, printable invoices, and one-tap reorder
- Buying guide and care FAQ, adjustable font size
- Interactive 3D logo that can be rotated by dragging, built without a 3D library

### Admin panel

- Strain catalog with a photo editor (crop, zoom, pan, automatic compression via Canvas)
- Birth batch management: age, survival rate, parent fish, tank location, daily care schedule
- Orders: payment verification, status flow, tracking numbers, invoices;
  paid orders are recorded into bookkeeping automatically
- Customers with order history and lifetime spend
- Finance: multiple accounts, income and expenses, receivables and payables,
  category reports, monthly profit, CSV export
- Shop settings: payment methods, shipping services, coupons, WhatsApp number

## Architecture

- **React 18 + Vite 5**, React Router in hash mode for GitHub Pages hosting
- **Tailwind CSS 3** for styling, **Recharts** for finance charts,
  **lucide-react** for icons
- **Bilingual UI** through a small in-house i18n layer (`src/i18n/`):
  `LanguageProvider`, `useLanguage()` / `t()`, persisted language choice,
  `?lang=` URL support, and locale-aware currency and date formatting
- **ESLint + Prettier** for code quality, **Vitest** for unit tests,
  **GitHub Actions** CI on every push

```
src/
  components/        storefront, admin screens, finance tabs
  i18n/              language provider, toggle, translation dictionary
  lib/               Supabase client + data access layer (local fallback)
  utils/             storage, orders, finance, auth logic with tests
supabase/migrations/ versioned Postgres schema with Row Level Security
docs/                Supabase setup guide and architecture decisions
```

## Two modes, stated honestly

- **Local/demo mode (no Supabase env vars):** data lives in the browser's
  `localStorage`, the seller login check runs client-side, and totals/stock
  are computed in the browser. Perfect for the public demo and trying the
  shop, but not production-secure and not synced between devices.
- **Supabase mode (env vars set):** the UI is wired to Postgres through
  `src/lib/db.js`. Catalog, batches, settings, orders, and finance load from
  the database; admin edits sync back through the same boundary; checkout
  creates orders through the server-priced `create_order` function with
  atomic stock decrement; the seller signs in with Supabase Auth and must
  have `profiles.role = 'admin'`.

The Supabase path is code-complete but **not yet verified against a live
project** — that needs the owner's Supabase account (see
`docs/SUPABASE_SETUP.md`). Until then it is tested at the unit level only.

## Database: Supabase

- **Postgres schema** (`supabase/migrations/`): profiles, products, batches,
  customers, orders, order items, payments, finance transactions, public
  settings, and private payment settings, with foreign keys, check
  constraints, indexes, and automatic `updated_at` triggers.
- **Row Level Security on every table:** the public can read only active
  products/batches and public shop settings; customers, orders, payments,
  finance, and bank details are admin-only.
- **Server-priced orders with stock control:** `create_order` validates the
  cart, recomputes totals from product prices, locks ready batches
  oldest-first, rejects overselling, and decrements stock atomically.
- **Private payment instructions:** bank accounts, QRIS, and e-wallets live
  in `private_settings` and are released only for an existing order
  (invoice + phone) via `get_payment_instructions`.
- **Storage bucket** for product photos: public read, admin write.
- **Graceful fallback:** with no Supabase env vars the app keeps running on
  localStorage exactly as before; add the two env vars from `.env.example`
  to switch to Supabase.

Remaining roadmap: verify against a live Supabase project, Realtime order
updates, photo uploads to Storage, and optional Midtrans payments.
Architecture decisions are recorded in `docs/ARCHITECTURE.md`.

## Run locally

```bash
npm install
npm run dev        # development server
npm run dev:demo   # demo mode with sample data
npm test           # unit tests (Vitest)
npm run build      # production build
npm run lint       # ESLint
```

## Author

**Jery Putra Jaya** — Web3 builder and Informatics Engineering student from
Bengkulu, Indonesia. Bencoleen Guppy is the web shop for his own guppy
breeding business.

- GitHub: https://github.com/jeryputrajaya
- LinkedIn: https://www.linkedin.com/in/jeryputrajaya/
- X: https://x.com/jeryputrajaya

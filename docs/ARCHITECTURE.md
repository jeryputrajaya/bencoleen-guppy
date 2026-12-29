# Architecture Decisions

Brief record of how this codebase is organized and why, so future changes
stay professional instead of accreting.

## Layers

- `src/components/` — React UI. Customer storefront and admin panel.
- `src/i18n/` — bilingual EN/ID layer. Indonesian is the default because
  customers are Indonesian; English is one toggle away for portfolio and
  international visitors. Dictionary completeness is enforced by tests.
- `src/lib/` — infrastructure boundary. `supabaseClient.js` owns the backend
  connection; `db.js` is the only module UI code should call for data.
- `src/utils/` — pure domain logic (orders, finance, storage formatting)
  with unit tests. Keep business rules here, not inside components.
- `supabase/migrations/` — versioned database schema. Every schema change
  is a new numbered migration; never edit an applied migration.

## Decisions

1. **Graceful degradation.** Without Supabase env vars the app runs fully
   on localStorage. This keeps the public demo alive and lets the owner
   connect the real database when ready, with no code change.
2. **Security in the database, not the UI.** Row Level Security decides
   access; hiding a button is never the protection. Order totals are
   recomputed server-side by `create_order`; client prices are untrusted.
3. **Explicit error results.** Data-layer functions resolve to
   `{ data, error }` instead of throwing for expected failures, so callers
   must handle errors visibly.
4. **Incremental migration over big-bang refactor.** Components keep their
   `useStore` state shapes; `App.jsx` wraps the collection setters so every
   change is diffed (`diffCollection`) and persisted through `db.js`, and
   initial state loads from Postgres when configured. Checkout and payment
   proof call `db.js` directly. Row<->app-shape mapping lives only in
   `db.js`. This wires products, batches, orders, finance, and settings
   without rewriting working screens.
5. **Private payment details.** Bank/QRIS/e-wallet data lives in
   `private_settings` (admin-only RLS) and reaches a buyer only through
   `get_payment_instructions(invoice, phone)` for their own order.
6. **Stock is server-enforced.** `create_order` locks ready batches
   (active, unsold, >= 90 days) oldest-first, rejects overselling, and
   increments `sold_count` atomically; `validateStock` mirrors the rule in
   the UI for instant feedback.
7. **English code, bilingual product.** Identifiers, comments, docs, and
   commit messages are English; customer-facing text is ID/EN.

## Future steps (deliberately not in this pass)

- Verify the wired Supabase path against a live project (needs the
  owner's account), then seed real catalog data.
- TypeScript migration: worthwhile for the data layer first
  (`src/lib`), then components. Skipped now to avoid a risky mass refactor
  of working UI in the same change as the database foundation.
- Realtime order notifications and Midtrans payment integration.
- Split the ~746 kB bundle with route-level code splitting.

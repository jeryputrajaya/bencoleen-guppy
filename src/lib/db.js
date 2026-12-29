/**
 * Data access layer — the single boundary between UI components and storage.
 *
 * Architecture decision: components currently own state through the
 * `useStore` localStorage hook. Rather than a risky big-bang refactor, this
 * module introduces the professional boundary first:
 *
 *   - When Supabase env vars are configured, functions below talk to
 *     Postgres through the anon key, constrained by Row Level Security.
 *   - When they are absent, functions fall back to the existing localStorage
 *     keys, so the demo and current behavior are unchanged.
 *
 * Every async function resolves to `{ data, error }` and never throws for
 * expected backend failures, so callers handle errors explicitly instead of
 * crashing the UI. Order creation always goes through the server-side
 * `create_order` function, which recomputes totals from product prices;
 * client-supplied prices/totals are never trusted.
 */
import { isSupabaseConfigured, supabase } from './supabaseClient';

const LOCAL_KEYS = {
  products: 'bg_strains',
  batches: 'bg_batches',
  orders: 'bg_orders',
  finance: 'bg_tx',
  settings: 'bg_settings',
};

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { data: value, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

const ok = (data) => ({ data, error: null });
const fail = (error) => ({ data: null, error });

/**
 * Pure total calculation mirroring the SQL `create_order` function.
 * Exported for tests and for showing an estimate in the UI; the server
 * value is always authoritative.
 */
export function calculateOrderTotals(items, shippingFeeIdr = 0, discountIdr = 0) {
  const subtotal = items.reduce((sum, item) => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPriceIdr ?? item.price) || 0;
    return sum + quantity * unitPrice;
  }, 0);
  const total = Math.max(0, subtotal + Number(shippingFeeIdr || 0) - Number(discountIdr || 0));
  return { subtotalIdr: subtotal, totalIdr: total };
}

/** Active products for the storefront. Falls back to local strains. */
export async function listProducts() {
  if (!isSupabaseConfigured) return ok(readLocal(LOCAL_KEYS.products, []));
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('name');
  return error ? fail(error) : ok(data);
}

/** Active batches (breeding stock). Falls back to local batches. */
export async function listBatches() {
  if (!isSupabaseConfigured) return ok(readLocal(LOCAL_KEYS.batches, []));
  const { data, error } = await supabase
    .from('batches')
    .select('*')
    .eq('is_active', true)
    .order('birth_date', { ascending: false });
  return error ? fail(error) : ok(data);
}

/**
 * Create an order. `items` is `[{ productId, quantity }]`; prices and totals
 * are computed server-side. In local fallback mode the order is appended to
 * the existing localStorage orders with locally computed totals.
 */
export async function createOrder({ customer, shipping, items, discountIdr = 0, coupon = '', paymentMethod = null, paymentStatus = 'Belum bayar', note = '' }) {
  if (!customer?.name || !customer?.phone || !Array.isArray(items) || items.length === 0) {
    return fail(new Error('customer name, phone, and at least one item are required'));
  }
  if (!isSupabaseConfigured) {
    const orders = readLocal(LOCAL_KEYS.orders, []);
    const { subtotalIdr, totalIdr } = calculateOrderTotals(items, shipping?.feeIdr, discountIdr);
    const order = {
      id: `local-${Date.now()}`,
      customer,
      shipping,
      items,
      subtotalIdr,
      totalIdr,
      status: 'Baru',
      createdAt: new Date().toISOString(),
    };
    const result = writeLocal(LOCAL_KEYS.orders, [order, ...orders]);
    return result.error ? result : ok(order);
  }
  const { data, error } = await supabase.rpc('create_order', {
    p_customer_name: customer.name,
    p_customer_phone: customer.phone,
    p_customer_address: customer.address ?? '',
    p_shipping_name: shipping?.name ?? '',
    p_shipping_fee_idr: shipping?.feeIdr ?? 0,
    p_items: items.map((item) => ({ product_id: item.productId, quantity: item.quantity })),
    p_discount_idr: discountIdr || 0,
    p_coupon: coupon || '',
    p_payment_method: paymentMethod,
    p_payment_status: paymentStatus === 'COD' ? 'COD' : 'Belum bayar',
    p_note: note || '',
  });
  return error ? fail(error) : ok(data);
}

/** Admin: list orders newest first. Local fallback reads stored orders. */
export async function listOrders() {
  if (!isSupabaseConfigured) return ok(readLocal(LOCAL_KEYS.orders, []));
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false });
  return error ? fail(error) : ok(data);
}

/** Admin: update an order's status/payment fields. */
export async function updateOrder(orderId, patch) {
  if (!isSupabaseConfigured) {
    const orders = readLocal(LOCAL_KEYS.orders, []);
    const next = orders.map((order) => (order.id === orderId ? { ...order, ...patch } : order));
    return writeLocal(LOCAL_KEYS.orders, next);
  }
  const { data, error } = await supabase
    .from('orders')
    .update(patch)
    .eq('id', orderId)
    .select()
    .single();
  return error ? fail(error) : ok(data);
}

/** Admin: finance transactions. Local fallback reads stored transactions. */
export async function listFinanceTransactions() {
  if (!isSupabaseConfigured) return ok(readLocal(LOCAL_KEYS.finance, []));
  const { data, error } = await supabase
    .from('finance_transactions')
    .select('*')
    .order('occurred_on', { ascending: false });
  return error ? fail(error) : ok(data);
}

/** Shop settings (single row). Local fallback reads stored settings. */
export async function getSettings() {
  if (!isSupabaseConfigured) return ok(readLocal(LOCAL_KEYS.settings, null));
  const { data, error } = await supabase.from('settings').select('*').eq('id', 1).single();
  if (error) return fail(error);
  // Private payment details are admin-readable only; for everyone else the
  // select simply returns nothing and checkout fetches them per order via
  // getPaymentInstructions instead.
  const { data: privateRow } = await supabase.from('private_settings').select('*').eq('id', 1).maybeSingle();
  return ok(settingsToApp(data, privateRow));
}

export { isSupabaseConfigured };

/* ------------------------------------------------------------------ *
 * Row <-> app-shape mappers. The UI speaks the local shapes it always
 * has (strains, batches, orders, tx, settings); Postgres speaks snake
 * case. Translation lives here, at the boundary, nowhere else.
 * ------------------------------------------------------------------ */

const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ''));

export const productToStrain = (row) => ({
  id: row.id,
  name: row.name,
  code: row.code,
  price: Number(row.price_idr) || 0,
  cost: Number(row.cost_idr) || 0,
  desc: row.description || '',
  photo: row.photo_url || '',
});

export const strainToProduct = (strain) => ({
  ...(isUuid(strain.id) ? { id: strain.id } : {}),
  name: strain.name,
  code: strain.code || strain.name,
  description: strain.desc || '',
  price_idr: Number(strain.price) || 0,
  cost_idr: Number(strain.cost) || 0,
  photo_url: strain.photo || null,
  is_active: true,
});

export const batchToApp = (row) => ({
  id: row.id,
  code: row.code,
  strain: row.strain_name,
  productId: row.product_id,
  birth: row.birth_date,
  count: row.initial_count,
  dead: row.dead_count,
  soldCount: row.sold_count || 0,
  sire: row.sire || '',
  dam: row.dam || '',
  tank: row.tank || '',
  note: row.note || '',
  sorted: row.sorted || null,
  sold: Boolean(row.is_sold),
});

export const appToBatch = (batch, strains = []) => ({
  ...(isUuid(batch.id) ? { id: batch.id } : {}),
  code: batch.code,
  product_id: isUuid(batch.productId)
    ? batch.productId
    : strains.find((s) => s.name === batch.strain && isUuid(s.id))?.id || null,
  strain_name: batch.strain,
  birth_date: batch.birth,
  initial_count: Number(batch.count) || 0,
  dead_count: Number(batch.dead) || 0,
  sold_count: Number(batch.soldCount) || 0,
  sire: batch.sire || '',
  dam: batch.dam || '',
  tank: batch.tank || '',
  note: batch.note || '',
  sorted: batch.sorted || null,
  is_sold: Boolean(batch.sold),
  is_active: true,
});

export const orderToApp = (row) => ({
  id: row.id,
  no: row.invoice_no,
  customerId: row.customer_id || '',
  customerName: row.customer_name,
  phone: row.customer_phone,
  address: row.customer_address || '',
  items: (row.order_items || []).map((item) => ({
    strain: item.product_name,
    productId: item.product_id,
    qty: item.quantity,
    price: Number(item.unit_price_idr) || 0,
    cost: Number(item.unit_cost_idr) || 0,
  })),
  subtotal: Number(row.subtotal_idr) || 0,
  discount: Number(row.discount_idr) || 0,
  coupon: row.coupon || '',
  shipping: { name: row.shipping_name || '-', fee: Number(row.shipping_fee_idr) || 0 },
  total: Number(row.total_idr) || 0,
  payMethod: row.payment_method ? { type: row.payment_method, label: row.payment_method } : null,
  payStatus: row.payment_status,
  proof: row.proof_url || null,
  status: row.status,
  courier: row.courier || '',
  resi: row.resi || '',
  note: row.note || '',
  date: String(row.created_at || '').slice(0, 10),
  paidAt: row.paid_at || undefined,
  accountId: row.account || undefined,
  history: Array.isArray(row.history) ? row.history : [],
});

/** Map an app-order patch to orders-table columns (unknown keys dropped). */
export const appOrderPatchToRow = (patch) => {
  const row = {};
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.payStatus !== undefined) row.payment_status = patch.payStatus;
  if (patch.courier !== undefined) row.courier = patch.courier;
  if (patch.resi !== undefined) row.resi = patch.resi;
  if (patch.note !== undefined) row.note = patch.note;
  if (patch.history !== undefined) row.history = patch.history;
  if (patch.paidAt !== undefined) row.paid_at = patch.paidAt || null;
  if (patch.accountId !== undefined) row.account = patch.accountId || null;
  if (patch.proof !== undefined) row.proof_url = patch.proof;
  return row;
};

export const txToApp = (row) => ({
  id: row.id,
  type: row.type,
  category: row.category || undefined,
  date: row.occurred_on,
  accountId: row.account || undefined,
  party: row.party || '',
  item: row.item || '',
  qty: Number(row.quantity) || 1,
  total: Number(row.total_idr) || 0,
  ref: row.reference || undefined,
});

export const appToTx = (tx) => ({
  ...(isUuid(tx.id) ? { id: tx.id } : {}),
  type: tx.type,
  category: tx.category || '',
  account: tx.accountId || 'cash',
  party: tx.party || '',
  item: tx.item || '',
  quantity: Number(tx.qty) || 1,
  total_idr: Number(tx.total) || 0,
  reference: tx.ref || null,
  occurred_on: tx.date,
});

export const settingsToApp = (row, privateRow = null) => ({
  shopName: row.shop_name,
  wa: row.whatsapp || '',
  address: row.address || '',
  banks: privateRow?.banks || [],
  qris: privateRow?.qris_url || '',
  ewallets: privateRow?.ewallets || [],
  cod: row.cod_enabled !== false,
  shipping: row.shipping_options || [],
  coupons: row.coupons || [],
  footer: row.invoice_footer || '',
});

export const appToSettings = (settings) => ({
  id: 1,
  shop_name: settings.shopName,
  whatsapp: settings.wa || '',
  address: settings.address || '',
  cod_enabled: settings.cod !== false,
  shipping_options: settings.shipping || [],
  coupons: settings.coupons || [],
  invoice_footer: settings.footer || '',
});

export const appToPrivateSettings = (settings) => ({
  id: 1,
  banks: settings.banks || [],
  qris_url: settings.qris || null,
  ewallets: settings.ewallets || [],
});

/* ------------------------------------------------------------------ *
 * Stock validation mirror of the SQL create_order decrement logic.
 * Ready stock = alive fish in unsold batches at least 90 days old.
 * ------------------------------------------------------------------ */

export function readyStock(batches, strainName, now = Date.now()) {
  return batches
    .filter((b) => b.strain === strainName && !b.sold)
    .filter((b) => Math.floor((now - new Date(b.birth + 'T00:00:00')) / 864e5) >= 90)
    .reduce((sum, b) => sum + Math.max(0, b.count - (b.dead || 0) - (b.soldCount || 0)), 0);
}

/** Returns list of { strain, requested, available } oversells (empty = ok). */
export function validateStock(items, batches, now = Date.now()) {
  const wanted = new Map();
  for (const item of items) {
    const name = item.strain || item.name;
    wanted.set(name, (wanted.get(name) || 0) + (Number(item.qty ?? item.quantity) || 0));
  }
  return [...wanted.entries()]
    .map(([strain, requested]) => ({ strain, requested, available: readyStock(batches, strain, now) }))
    .filter((entry) => entry.requested > entry.available);
}

/* ------------------------------------------------------------------ *
 * Collection diff used by App-level sync wrappers: components keep
 * calling setX(nextArray); the wrapper diffs and persists changes.
 * ------------------------------------------------------------------ */

export function diffCollection(prev, next) {
  const prevById = new Map(prev.map((item) => [item.id, item]));
  const nextIds = new Set(next.map((item) => item.id));
  return {
    upserts: next.filter(
      (item) => !prevById.has(item.id) || JSON.stringify(prevById.get(item.id)) !== JSON.stringify(item),
    ),
    deletes: prev.filter((item) => !nextIds.has(item.id)),
  };
}

/* ------------------------------------------------------------------ *
 * Admin CRUD (Supabase when configured; local fallback writes the same
 * localStorage keys the UI already uses).
 * ------------------------------------------------------------------ */

async function upsertRow(table, row) {
  const { data, error } = await supabase.from(table).upsert(row).select().single();
  return error ? fail(error) : ok(data);
}

async function deleteRow(table, id) {
  if (!isUuid(id)) return ok(null);
  const { error } = await supabase.from(table).delete().eq('id', id);
  return error ? fail(error) : ok(null);
}

export async function saveProduct(strain) {
  if (!isSupabaseConfigured) return ok(strain);
  return upsertRow('products', strainToProduct(strain));
}
export async function deleteProduct(id) {
  if (!isSupabaseConfigured) return ok(null);
  return deleteRow('products', id);
}
export async function saveBatch(batch, strains) {
  if (!isSupabaseConfigured) return ok(batch);
  return upsertRow('batches', appToBatch(batch, strains));
}
export async function deleteBatch(id) {
  if (!isSupabaseConfigured) return ok(null);
  return deleteRow('batches', id);
}
export async function saveFinanceTransaction(tx) {
  if (!isSupabaseConfigured) return ok(tx);
  return upsertRow('finance_transactions', appToTx(tx));
}
export async function deleteFinanceTransaction(id) {
  if (!isSupabaseConfigured) return ok(null);
  return deleteRow('finance_transactions', id);
}
export async function deleteOrder(id) {
  if (!isSupabaseConfigured) return ok(null);
  return deleteRow('orders', id);
}

/** Admin: persist public + private settings (bank details stay private). */
export async function updateSettings(settings) {
  if (!isSupabaseConfigured) return writeLocal(LOCAL_KEYS.settings, settings);
  const pub = await upsertRow('settings', appToSettings(settings));
  if (pub.error) return pub;
  return upsertRow('private_settings', appToPrivateSettings(settings));
}

/**
 * Payment instructions (bank accounts, QRIS, e-wallets) are private: they
 * are released only for an existing order matching invoice + phone, via the
 * get_payment_instructions RPC. Local mode reads local settings.
 */
export async function getPaymentInstructions(invoiceNo, phone) {
  if (!isSupabaseConfigured) {
    const settings = readLocal(LOCAL_KEYS.settings, null);
    return ok({
      banks: settings?.banks || [],
      qris_url: settings?.qris || '',
      ewallets: settings?.ewallets || [],
    });
  }
  const { data, error } = await supabase.rpc('get_payment_instructions', {
    p_invoice_no: invoiceNo,
    p_customer_phone: phone,
  });
  return error ? fail(error) : ok(data);
}

/** Customer: record a payment proof upload against an order. */
export async function recordPaymentProof(orderId, proofUrl, amountIdr, method) {
  if (!isSupabaseConfigured || !isUuid(orderId)) return ok(null);
  const { data, error } = await supabase
    .from('payments')
    .insert({ order_id: orderId, method: method || 'transfer', amount_idr: amountIdr || 0, proof_url: proofUrl })
    .select()
    .single();
  if (error) return fail(error);
  return updateOrder(orderId, { payment_status: 'Menunggu verifikasi', proof_url: proofUrl }).then((result) =>
    result.error ? result : ok(data),
  );
}

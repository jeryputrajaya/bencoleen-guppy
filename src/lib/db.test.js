import { describe, expect, it, beforeEach, vi } from 'vitest';
import { calculateOrderTotals, createOrder, isSupabaseConfigured, listProducts } from './db';

describe('calculateOrderTotals', () => {
  it('sums quantity x unit price and adds shipping', () => {
    const totals = calculateOrderTotals(
      [
        { quantity: 2, unitPriceIdr: 150000 },
        { quantity: 3, unitPriceIdr: 120000 },
      ],
      15000,
    );
    expect(totals.subtotalIdr).toBe(660000);
    expect(totals.totalIdr).toBe(675000);
  });

  it('applies discount and never goes below zero', () => {
    expect(calculateOrderTotals([{ quantity: 1, price: 10000 }], 0, 50000).totalIdr).toBe(0);
  });

  it('ignores malformed numbers instead of producing NaN', () => {
    const totals = calculateOrderTotals([{ quantity: 'x', unitPriceIdr: undefined }]);
    expect(totals).toEqual({ subtotalIdr: 0, totalIdr: 0 });
  });
});

describe('local fallback when Supabase is not configured', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    });
  });

  it('reports unconfigured in the test environment', () => {
    expect(isSupabaseConfigured).toBe(false);
  });

  it('listProducts reads local strains', async () => {
    localStorage.setItem('bg_strains', JSON.stringify([{ id: 's1', name: 'AFR' }]));
    const { data, error } = await listProducts();
    expect(error).toBeNull();
    expect(data).toEqual([{ id: 's1', name: 'AFR' }]);
  });

  it('createOrder appends locally with computed totals', async () => {
    const { data, error } = await createOrder({
      customer: { name: 'Budi', phone: '08123456789' },
      shipping: { name: 'Kurir lokal', feeIdr: 15000 },
      items: [{ productId: 's1', quantity: 2, unitPriceIdr: 150000 }],
    });
    expect(error).toBeNull();
    expect(data.totalIdr).toBe(315000);
    const stored = JSON.parse(localStorage.getItem('bg_orders'));
    expect(stored).toHaveLength(1);
    expect(stored[0].status).toBe('Baru');
  });

  it('createOrder validates required fields without throwing', async () => {
    const { data, error } = await createOrder({ customer: {}, items: [] });
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
  });
});

import {
  productToStrain,
  strainToProduct,
  batchToApp,
  orderToApp,
  appOrderPatchToRow,
  settingsToApp,
  appToSettings,
  appToPrivateSettings,
  readyStock,
  validateStock,
  diffCollection,
  getPaymentInstructions,
} from './db';
import { signInAdmin, getAdminSession, signOutAdmin } from './auth';

describe('row mappers', () => {
  it('maps product rows to strains and back, dropping non-uuid ids', () => {
    const strain = productToStrain({
      id: 's1',
      name: 'AFR',
      code: 'AFR',
      price_idr: 150000,
      cost_idr: 90000,
      description: 'Red',
      photo_url: null,
    });
    expect(strain).toMatchObject({ name: 'AFR', price: 150000, cost: 90000, desc: 'Red', photo: '' });
    expect(strainToProduct(strain).id).toBeUndefined();
    const uuid = '123e4567-e89b-12d3-a456-426614174000';
    expect(strainToProduct({ ...strain, id: uuid }).id).toBe(uuid);
  });

  it('maps batches and orders to app shapes', () => {
    const batch = batchToApp({
      id: 'b1',
      code: 'BG-1',
      strain_name: 'AFR',
      birth_date: '2026-01-01',
      initial_count: 60,
      dead_count: 8,
      sold_count: 5,
    });
    expect(batch).toMatchObject({ strain: 'AFR', count: 60, dead: 8, soldCount: 5 });
    const order = orderToApp({
      id: 'o1',
      invoice_no: 'INV-1',
      customer_name: 'Budi',
      customer_phone: '0812',
      status: 'Baru',
      payment_status: 'Belum bayar',
      subtotal_idr: 300000,
      total_idr: 315000,
      shipping_fee_idr: 15000,
      created_at: '2026-12-29T00:00:00Z',
      order_items: [{ product_name: 'AFR', quantity: 2, unit_price_idr: 150000, unit_cost_idr: 90000 }],
    });
    expect(order).toMatchObject({ no: 'INV-1', total: 315000, date: '2026-12-29' });
    expect(order.items[0]).toMatchObject({ strain: 'AFR', qty: 2, price: 150000 });
  });

  it('maps order patches to columns and drops unknown keys', () => {
    expect(appOrderPatchToRow({ status: 'Dikirim', payStatus: 'Lunas', bogus: 1 })).toEqual({
      status: 'Dikirim',
      payment_status: 'Lunas',
    });
  });

  it('keeps bank details out of public settings mapping', () => {
    const pub = appToSettings({ shopName: 'BG', banks: [{ number: '123' }], qris: 'x', ewallets: [] });
    expect(pub).not.toHaveProperty('banks');
    expect(pub).not.toHaveProperty('qris_url');
    expect(appToPrivateSettings({ banks: [{ number: '123' }], qris: 'x' }).banks).toHaveLength(1);
    const app = settingsToApp({ shop_name: 'BG', cod_enabled: true, shipping_options: [], coupons: [] }, null);
    expect(app.banks).toEqual([]);
  });
});

describe('stock validation mirror', () => {
  const now = new Date('2026-12-29T00:00:00').getTime();
  const batches = [
    { strain: 'AFR', birth: '2026-08-01', count: 60, dead: 8, soldCount: 5, sold: false },
    { strain: 'AFR', birth: '2026-12-20', count: 40, dead: 0, soldCount: 0, sold: false },
  ];
  it('counts only ready (>=90 days) alive unsold fish', () => {
    expect(readyStock(batches, 'AFR', now)).toBe(47);
  });
  it('flags oversell and merges duplicate items', () => {
    expect(
      validateStock(
        [
          { strain: 'AFR', qty: 40 },
          { strain: 'AFR', qty: 8 },
        ],
        batches,
        now,
      ),
    ).toEqual([{ strain: 'AFR', requested: 48, available: 47 }]);
    expect(validateStock([{ strain: 'AFR', qty: 47 }], batches, now)).toEqual([]);
  });
});

describe('diffCollection', () => {
  it('detects upserts and deletes', () => {
    const prev = [
      { id: 'a', v: 1 },
      { id: 'b', v: 2 },
    ];
    const next = [
      { id: 'a', v: 9 },
      { id: 'c', v: 3 },
    ];
    const { upserts, deletes } = diffCollection(prev, next);
    expect(upserts.map((i) => i.id)).toEqual(['a', 'c']);
    expect(deletes.map((i) => i.id)).toEqual(['b']);
  });
});

describe('auth and payment instructions when unconfigured', () => {
  it('admin auth reports not configured instead of throwing', async () => {
    expect((await signInAdmin('a@b.c', 'secret')).error).toBeInstanceOf(Error);
    expect((await getAdminSession()).data).toBeNull();
    expect((await signOutAdmin()).error).toBeNull();
  });
  it('payment instructions fall back to local settings', async () => {
    localStorage.setItem('bg_settings', JSON.stringify({ banks: [{ number: '123' }], qris: 'qr', ewallets: [] }));
    const { data, error } = await getPaymentInstructions('INV-1', '0812');
    expect(error).toBeNull();
    expect(data.banks).toHaveLength(1);
  });
});

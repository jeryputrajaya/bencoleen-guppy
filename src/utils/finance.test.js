import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  balances,
  fx,
  periodRange,
  defaultAccounts,
  sumByType,
  totalsByCategory,
  fishPurchases,
  stockValue,
  outstanding,
  strainSales,
  monthlyCashflow,
  adjustOpening,
  newTxDraft,
} from './finance';

describe('fx (melengkapi transaksi lama)', () => {
  it('pemasukan lama jadi kas + Penjualan', () => {
    expect(fx({ type: 'in', total: 1 })).toMatchObject({ accountId: 'kas', category: 'Penjualan' });
  });
  it('pengeluaran lama jadi kas + Lainnya', () => {
    expect(fx({ type: 'out', total: 1 })).toMatchObject({ accountId: 'kas', category: 'Lainnya' });
  });
  it('nilai yang sudah ada tidak ditimpa', () => {
    expect(fx({ type: 'in', accountId: 'bank', category: 'Ongkir Diterima' })).toMatchObject({
      accountId: 'bank',
      category: 'Ongkir Diterima',
    });
  });
});

describe('balances (saldo basis kas)', () => {
  const acc = [
    { id: 'kas', name: 'Kas', opening: 100000 },
    { id: 'bank', name: 'Bank', opening: 0 },
  ];
  it('saldo awal saja', () => {
    expect(balances(acc, [])).toEqual({ kas: 100000, bank: 0 });
  });
  it('pemasukan menambah, pengeluaran mengurangi', () => {
    const tx = [
      { type: 'in', accountId: 'kas', total: 50000 },
      { type: 'out', accountId: 'kas', total: 30000 },
    ];
    expect(balances(acc, tx).kas).toBe(120000);
  });
  it('transfer memindahkan saldo, total tetap', () => {
    const r = balances(acc, [{ type: 'transfer', accountId: 'kas', toAccountId: 'bank', total: 40000 }]);
    expect(r).toEqual({ kas: 60000, bank: 40000 });
    expect(r.kas + r.bank).toBe(100000);
  });
  it('transaksi lama tanpa akun masuk ke kas', () => {
    expect(balances(acc, [{ type: 'in', total: 5000 }]).kas).toBe(105000);
  });
  it('total berupa teks angka tetap dihitung', () => {
    expect(balances(acc, [{ type: 'in', accountId: 'bank', total: '2500' }]).bank).toBe(2500);
  });
  it('akun bawaan ada 3', () => {
    expect(defaultAccounts().map((a) => a.id)).toEqual(['kas', 'bank', 'ewallet']);
  });
});

describe('periodRange', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('bulan ini', () => expect(periodRange('bulan')).toEqual(['2026-12-01', '2026-12-31']));
  it('bulan lalu', () => expect(periodRange('lalu')).toEqual(['2026-11-01', '2026-11-30']));
  it('3 bulan terakhir', () => expect(periodRange('3bulan')).toEqual(['2026-10-01', '2026-12-31']));
  it('tahun ini', () => expect(periodRange('tahun')).toEqual(['2026-01-01', '2026-12-31']));
  it('semua waktu', () => expect(periodRange('semua')).toEqual(['0000-01-01', '9999-12-31']));
  it('bulan lalu saat Januari = Desember tahun lalu', () => {
    vi.setSystemTime(new Date(2027, 0, 5, 12, 0, 0));
    expect(periodRange('lalu')).toEqual(['2026-12-01', '2026-12-31']);
  });
  it('Februari kabisat', () => {
    vi.setSystemTime(new Date(2028, 1, 10, 12, 0, 0));
    expect(periodRange('bulan')).toEqual(['2028-02-01', '2028-02-29']);
  });
});

describe('hitungan laporan', () => {
  const list = [
    { type: 'in', category: 'Penjualan', total: 300000, date: '2026-12-02' },
    { type: 'in', category: 'Ongkir Diterima', total: 15000, date: '2026-12-02' },
    { type: 'out', category: 'Pakan', total: 200000, date: '2026-12-05' },
    { type: 'out', category: 'Pakan', total: 50000, date: '2026-11-20' },
    { type: 'out', category: 'Pembelian Indukan', total: 90000, date: '2026-11-21' },
    { type: 'transfer', category: '', total: 40000, date: '2026-11-22' },
  ];

  it('sumByType menjumlah per jenis', () => {
    expect(sumByType(list, 'in')).toBe(315000);
    expect(sumByType(list, 'out')).toBe(340000);
  });
  it('totalsByCategory mengelompokkan dan mengurutkan dari terbesar', () => {
    expect(totalsByCategory(list, 'out')).toEqual([
      ['Pakan', 250000],
      ['Pembelian Indukan', 90000],
    ]);
  });
  it('totalsByCategory kosong menghasilkan array kosong', () => {
    expect(totalsByCategory([], 'in')).toEqual([]);
  });
  it('fishPurchases hanya kategori Pembelian Indukan', () => {
    expect(fishPurchases(list)).toBe(90000);
  });
  it('monthlyCashflow: per bulan, bulan terbaru dulu, transfer diabaikan', () => {
    expect(monthlyCashflow(list)).toEqual([
      { Bulan: '2026-12', Masuk: 315000, Keluar: 200000, Netto: 115000 },
      { Bulan: '2026-11', Masuk: 0, Keluar: 140000, Netto: -140000 },
    ]);
  });
});

describe('stockValue', () => {
  const strains = [{ name: 'AFR', cost: 90000 }];
  it('ikan hidup dibagi 2 (pasang) dikali HPP', () => {
    expect(stockValue([{ strain: 'AFR', count: 60, dead: 8, sold: false }], strains)).toBe(26 * 90000);
  });
  it('batch terjual tidak dihitung', () => {
    expect(stockValue([{ strain: 'AFR', count: 60, dead: 0, sold: true }], strains)).toBe(0);
  });
  it('strain tanpa HPP dianggap 0', () => {
    expect(stockValue([{ strain: 'XYZ', count: 10, dead: 0, sold: false }], strains)).toBe(0);
  });
});

describe('outstanding (sisa piutang/hutang)', () => {
  const debts = [
    { kind: 'piutang', amount: 100000, paid: 40000 },
    { kind: 'piutang', amount: 50000, paid: 50000 },
    { kind: 'hutang', amount: 70000, paid: 0 },
  ];
  it('piutang', () => expect(outstanding(debts, 'piutang')).toBe(60000));
  it('hutang', () => expect(outstanding(debts, 'hutang')).toBe(70000));
});

describe('strainSales', () => {
  const o = (payStatus, date, items) => ({ id: 'x', no: 'N', items, payStatus, date, paidAt: date });
  const orders = [
    o('Lunas', '2026-12-08', [{ strain: 'AFR', qty: 2, price: 150000, cost: 90000 }]),
    o('Lunas', '2026-12-09', [{ strain: 'AFR', qty: 1, price: 150000, cost: 90000 }]),
    o('Menunggu verifikasi', '2026-12-09', [{ strain: 'BGR', qty: 1, price: 120000, cost: 70000 }]),
    o('Lunas', '2026-10-01', [{ strain: 'BGR', qty: 1, price: 120000, cost: 70000 }]),
  ];
  it('hanya pesanan Lunas pada periode, digabung per strain', () => {
    expect(strainSales(orders, '2026-12-01', '2026-12-31')).toEqual([
      { Strain: 'AFR', Terjual_pasang: 3, Omzet: 450000, HPP: 270000, Laba_kotor: 180000, Margin_persen: 40 },
    ]);
  });
  it('tanpa data: kosong', () => expect(strainSales([], '0000-01-01', '9999-12-31')).toEqual([]));
});

describe('adjustOpening (setel saldo)', () => {
  it('koreksi masuk ke saldo awal sebesar selisih', () => {
    const acc = [
      { id: 'kas', opening: 100000 },
      { id: 'bank', opening: 0 },
    ];
    const r = adjustOpening(acc, 'kas', 180000, 150000); // saldo asli 180rb, aplikasi 150rb
    expect(r[0].opening).toBe(130000);
    expect(r[1].opening).toBe(0);
  });
  it('setelah koreksi, saldo aplikasi sama dengan saldo sebenarnya', () => {
    const acc = [{ id: 'kas', name: 'Kas', opening: 100000 }];
    const tx = [{ type: 'out', accountId: 'kas', total: 30000 }];
    const now = balances(acc, tx).kas; // 70.000
    const fixed = adjustOpening(acc, 'kas', 95000, now);
    expect(balances(fixed, tx).kas).toBe(95000);
  });
});

describe('newTxDraft', () => {
  const acc = [{ id: 'kas' }, { id: 'bank' }];
  it('pemasukan: kategori Penjualan, akun pertama', () => {
    expect(newTxDraft('in', acc, '2026-12-16')).toMatchObject({
      type: 'in',
      category: 'Penjualan',
      accountId: 'kas',
      toAccountId: 'bank',
      date: '2026-12-16',
      qty: 1,
    });
  });
  it('pengeluaran: kategori Pakan', () => {
    expect(newTxDraft('out', acc, '2026-12-16').category).toBe('Pakan');
  });
  it('tanpa akun: pakai kas', () => {
    expect(newTxDraft('in', [], 'x').accountId).toBe('kas');
  });
});

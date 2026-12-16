import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { balances, fx, periodRange, defaultAccounts } from './finance';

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

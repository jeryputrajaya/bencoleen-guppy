import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { normalizeOrder, waNumber, shopWa, invoiceNo, itemsText, defaultSettings } from './orders';

describe('normalizeOrder (pesanan format lama)', () => {
  const lama = { id: 'abcd1234', strain: 'Blue Grass', qty: 2, status: 'Selesai' };

  it('mengubah satu strain menjadi daftar items', () => {
    const o = normalizeOrder(lama);
    expect(o.items).toEqual([{ strain: 'Blue Grass', qty: 2, price: 0, cost: 0 }]);
  });
  it('memberi nomor LAMA-xxxx', () => {
    expect(normalizeOrder(lama).no).toBe('LAMA-ABCD');
  });
  it('Selesai dianggap Lunas, selain itu Belum bayar', () => {
    expect(normalizeOrder(lama).payStatus).toBe('Lunas');
    expect(normalizeOrder({ ...lama, status: 'Baru' }).payStatus).toBe('Belum bayar');
  });
  it('pesanan format baru dikembalikan apa adanya', () => {
    const baru = { id: 'x', items: [{ strain: 'AFR', qty: 1 }], total: 5 };
    expect(normalizeOrder(baru)).toBe(baru);
  });
});

describe('waNumber', () => {
  it('08xx menjadi 628xx', () => expect(waNumber('0812-3456-7890')).toBe('6281234567890'));
  it('yang sudah 62 tidak berubah', () => expect(waNumber('+62 812 3456 7890')).toBe('6281234567890'));
  it('kosong menjadi teks kosong', () => expect(waNumber(undefined)).toBe(''));
});

describe('shopWa', () => {
  it('memakai nomor dari pengaturan toko', () => expect(shopWa({ wa: '0812345' })).toBe('62812345'));
  it('tanpa pengaturan: kosong (tidak ada nomor cadangan orang lain)', () => {
    expect(shopWa({ wa: '' })).toBe('');
    expect(shopWa(undefined)).toBe('');
  });
});

describe('invoiceNo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 16, 2, 0, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('formatnya INV-YYMMDD-XXXX memakai tanggal lokal', () => {
    expect(invoiceNo()).toMatch(/^INV-261216-[A-Z0-9]{4}$/);
  });
});

describe('itemsText', () => {
  it('menggabungkan item', () => {
    const o = {
      items: [
        { strain: 'AFR', qty: 2 },
        { strain: 'BGR', qty: 1 },
      ],
    };
    expect(itemsText(o)).toBe('AFR x2, BGR x1');
  });
});

describe('defaultSettings', () => {
  it('tidak memuat nomor WhatsApp bawaan', () => expect(defaultSettings().wa).toBe(''));
  it('ada opsi ambil di tempat gratis', () => {
    expect(defaultSettings().shipping.find((s) => s.pickup).fee).toBe(0);
  });
});

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { today, ageDays, ageParts, ageText, alive, survival, status, seed } from './storage';

// Waktu dibekukan: Rabu, 16 Des 2026 pukul 12.00 WIB
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 16, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

describe('today', () => {
  it('memberi tanggal lokal format YYYY-MM-DD', () => {
    expect(today()).toBe('2026-12-16');
  });
  it('tetap tanggal lokal pukul 02.00 WIB (UTC masih hari sebelumnya)', () => {
    vi.setSystemTime(new Date(2026, 11, 16, 2, 0, 0));
    expect(today()).toBe('2026-12-16');
  });
});

describe('ageDays', () => {
  it('lahir hari ini = 0 hari', () => {
    expect(ageDays('2026-12-16')).toBe(0);
  });
  it('bertambah tepat saat pergantian hari lokal (bug UTC dulu)', () => {
    vi.setSystemTime(new Date(2026, 11, 16, 3, 0, 0)); // 03.00 WIB
    expect(ageDays('2026-12-15')).toBe(1);
  });
  it('tanggal di masa depan tidak negatif', () => {
    expect(ageDays('2027-01-01')).toBe(0);
  });
  it('menghitung 100 hari', () => {
    expect(ageDays('2026-09-07')).toBe(100);
  });
});

describe('ageParts dan ageText', () => {
  it('memecah 30 hari = 1 bulan', () => {
    expect(ageParts('2026-11-16')).toEqual({ m: 1, w: 0, d: 0 });
  });
  it('2 minggu 6 hari (20 hari)', () => {
    expect(ageText('2026-11-26')).toBe('2 minggu 6 hari');
  });
  it('melewati bagian yang bernilai 0 (60 hari = 2 bulan saja)', () => {
    expect(ageText('2026-10-17')).toBe('2 bulan');
  });
  it('gabungan bulan, minggu, hari (68 hari)', () => {
    expect(ageText('2026-10-09')).toBe('2 bulan 1 minggu 1 hari');
  });
  it('lahir hari ini', () => {
    expect(ageText('2026-12-16')).toBe('Lahir hari ini');
  });
  it('English singular/plural units', () => {
    vi.stubGlobal('window', { localStorage: { getItem: () => 'en' } });
    try {
      expect(ageText('2026-11-08')).toBe('1 month 1 week 1 day');
      expect(ageText('2026-10-09')).toBe('2 months 1 week 1 day');
      expect(ageText('2026-12-16')).toBe('Born today');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('alive dan survival', () => {
  it('menghitung ikan hidup', () => {
    expect(alive({ count: 60, dead: 8 })).toBe(52);
  });
  it('tidak pernah negatif', () => {
    expect(alive({ count: 5, dead: 9 })).toBe(0);
  });
  it('dead kosong dianggap 0', () => {
    expect(alive({ count: 10 })).toBe(10);
  });
  it('survival dalam persen, dibulatkan', () => {
    expect(survival({ count: 60, dead: 8 })).toBe(87);
    expect(survival({ count: 50, dead: 5 })).toBe(90);
  });
  it('count 0 tidak error (bagi nol)', () => {
    expect(survival({ count: 0, dead: 0 })).toBe(0);
  });
});

describe('status batch', () => {
  const b = (birth, extra = {}) => ({ birth, count: 10, dead: 0, sorted: null, sold: false, ...extra });
  it('Burayak kurang dari 14 hari', () => expect(status(b('2026-12-10'))).toBe('Burayak'));
  it('Pembesaran mulai 14 hari', () => expect(status(b('2026-12-02'))).toBe('Pembesaran'));
  it('Perlu Sortir mulai 30 hari jika belum disortir', () => {
    expect(status(b('2026-11-16'))).toBe('Perlu Sortir');
  });
  it('sudah disortir kembali Pembesaran', () => {
    expect(status(b('2026-11-16', { sorted: { m: 1 } }))).toBe('Pembesaran');
  });
  it('Siap Jual mulai 90 hari', () => expect(status(b('2026-09-17'))).toBe('Siap Jual'));
  it('Terjual/Habis jika sold', () => expect(status(b('2026-09-17', { sold: true }))).toBe('Terjual/Habis'));
  it('Terjual/Habis jika ikan hidup 0', () => {
    expect(status(b('2026-12-10', { count: 5, dead: 5 }))).toBe('Terjual/Habis');
  });
});

describe('seed (data demo)', () => {
  it('umur batch demo sesuai rencana (5, 20, 45, 100 hari)', () => {
    const ages = seed().batches.map((x) => ageDays(x.birth));
    expect(ages).toEqual([100, 45, 20, 5]);
  });
  it('semua transaksi punya tanggal lokal valid', () => {
    seed().tx.forEach((t) => expect(t.date).toMatch(/^\d{4}-\d{2}-\d{2}$/));
  });
});

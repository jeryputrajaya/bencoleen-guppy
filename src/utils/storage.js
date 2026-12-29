import { useState, useEffect } from 'react';

export const uid = () => Math.random().toString(36).slice(2, 9);
export const monthOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const currentLocale = () => {
  try {
    return window.localStorage.getItem('bencoleen-lang') === 'en' ? 'en-US' : 'id-ID';
  } catch {
    return 'id-ID';
  }
};
export const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString(currentLocale());
export const ageDays = (d) => Math.max(0, Math.floor((Date.now() - new Date(d + 'T00:00:00')) / 864e5));
export const ageParts = (d) => {
  let a = ageDays(d);
  const m = Math.floor(a / 30);
  a -= m * 30;
  const w = Math.floor(a / 7);
  return { m, w, d: a - w * 7 };
};
// Umur rinci, mis. "2 bulan 1 minggu 3 hari" (bagian bernilai 0 dilewati)
export const ageText = (d) => {
  const { m, w, d: dd } = ageParts(d);
  const out = [];
  const en = currentLocale() === 'en-US';
  const unit = (n, one, many, id) => `${n} ${en ? (n === 1 ? one : many) : id}`;
  if (m) out.push(unit(m, 'month', 'months', 'bulan'));
  if (w) out.push(unit(w, 'week', 'weeks', 'minggu'));
  if (dd) out.push(unit(dd, 'day', 'days', 'hari'));
  return out.length ? out.join(' ') : en ? 'Born today' : 'Lahir hari ini';
};
export const fmtDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString(currentLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
export const alive = (b) => Math.max(0, b.count - (b.dead || 0));
export const survival = (b) => (b.count ? Math.round((alive(b) / b.count) * 100) : 0);
export const status = (b) => {
  const a = ageDays(b.birth);
  if (b.sold || alive(b) === 0) return 'Terjual/Habis';
  if (a >= 90) return 'Siap Jual';
  if (a >= 30 && !b.sorted) return 'Perlu Sortir';
  if (a >= 14) return 'Pembesaran';
  return 'Burayak';
};

export function useStore(key, init) {
  const [v, setV] = useState(() => {
    try {
      const s = localStorage.getItem(key);
      return s ? JSON.parse(s) : init;
    } catch {
      return init;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {
      window.dispatchEvent(new Event('bg-storage-full'));
    }
  }, [key, v]);
  return [v, setV];
}

// Kompres foto: resize maks 800px, WebP, turunkan kualitas sampai <= ~200KB
export function compressImage(file, max = 800) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = 0.8,
        out = c.toDataURL('image/webp', q);
      while (out.length * 0.75 > 200 * 1024 && q > 0.3) {
        q -= 0.1;
        out = c.toDataURL('image/webp', q);
      }
      URL.revokeObjectURL(url);
      res(out);
    };
    img.onerror = () => rej(new Error('Gagal membaca gambar'));
    img.src = url;
  });
}

// Tanggal lokal n hari yang lalu (bukan toISOString, karena itu memakai UTC)
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${monthOf(d)}-${String(d.getDate()).padStart(2, '0')}`;
}
const fish = (a, b) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#ecfeff"/><path d="M120 150 Q200 80 270 150 Q200 220 120 150Z" fill="${a}"/><path d="M265 150 L350 90 Q330 150 350 210Z" fill="${b}"/><circle cx="155" cy="140" r="7" fill="#111"/></svg>`,
  );

export const seed = () => ({
  strains: [
    {
      id: 's1',
      name: 'Albino Full Red (AFR)',
      code: 'AFR',
      price: 150000,
      cost: 90000,
      desc: 'Tubuh merah solid, mata merah, ekor delta lebar.',
      photo: fish('#ef4444', '#dc2626'),
    },
    {
      id: 's2',
      name: 'Blue Grass',
      code: 'BGR',
      price: 120000,
      cost: 70000,
      desc: 'Corak grass biru metalik di seluruh ekor dan dorsal.',
      photo: fish('#3b82f6', '#06b6d4'),
    },
    {
      id: 's3',
      name: 'HB White',
      code: 'HBW',
      price: 100000,
      cost: 60000,
      desc: 'Half black body, ekor putih bersih.',
      photo: fish('#e5e7eb', '#f8fafc'),
    },
    {
      id: 's4',
      name: 'Metal Red Lace',
      code: 'MRL',
      price: 130000,
      cost: 80000,
      desc: 'Metalik merah dengan pola lace halus.',
      photo: fish('#f97316', '#be123c'),
    },
  ],
  batches: [
    {
      id: 'b1',
      code: 'BG-001',
      strain: 'Albino Full Red (AFR)',
      birth: daysAgo(100),
      count: 60,
      dead: 8,
      sire: 'AFR-J1',
      dam: 'AFR-B2',
      tank: 'Rak A - Tank 01',
      note: '',
      sorted: { m: 20, f: 25, top: 10, std: 22, cull: 13 },
      sold: false,
    },
    {
      id: 'b2',
      code: 'BG-002',
      strain: 'Blue Grass',
      birth: daysAgo(45),
      count: 80,
      dead: 10,
      sire: 'BGR-J1',
      dam: 'BGR-B1',
      tank: 'Rak A - Tank 02',
      note: '',
      sorted: null,
      sold: false,
    },
    {
      id: 'b3',
      code: 'BG-003',
      strain: 'HB White',
      birth: daysAgo(20),
      count: 50,
      dead: 5,
      sire: 'HBW-J2',
      dam: 'HBW-B1',
      tank: 'Rak B - Tank 03',
      note: '',
      sorted: null,
      sold: false,
    },
    {
      id: 'b4',
      code: 'BG-004',
      strain: 'Metal Red Lace',
      birth: daysAgo(5),
      count: 40,
      dead: 0,
      sire: 'MRL-J1',
      dam: 'MRL-B3',
      tank: 'Rak B - Tank 04',
      note: 'Baru lahir',
      sorted: null,
      sold: false,
    },
  ],
  tx: [
    { id: 't1', type: 'in', date: daysAgo(10), party: 'Budi', item: 'Albino Full Red (AFR)', qty: 5, total: 750000 },
    { id: 't2', type: 'in', date: daysAgo(3), party: 'Sari', item: 'Blue Grass', qty: 3, total: 360000 },
    {
      id: 't3',
      type: 'out',
      category: 'Pakan',
      date: daysAgo(12),
      party: 'Toko Pakan',
      item: 'Pakan & artemia',
      qty: 1,
      total: 200000,
    },
    {
      id: 't4',
      type: 'out',
      category: 'Listrik',
      date: daysAgo(6),
      party: 'PLN',
      item: 'Listrik',
      qty: 1,
      total: 150000,
    },
    { id: 't5', type: 'in', date: daysAgo(40), party: 'Andi', item: 'HB White', qty: 4, total: 400000 },
    {
      id: 't7',
      type: 'in',
      date: daysAgo(8),
      accountId: 'bank',
      category: 'Penjualan',
      party: 'Customer Demo',
      item: 'INV-DEMO-0001 Albino Full Red (AFR) x2',
      qty: 1,
      total: 300000,
      ref: 'o1',
    },
    {
      id: 't8',
      type: 'in',
      date: daysAgo(8),
      accountId: 'bank',
      category: 'Ongkir Diterima',
      party: 'Customer Demo',
      item: 'Ongkir INV-DEMO-0001',
      qty: 1,
      total: 15000,
      ref: 'o1',
    },
    {
      id: 't6',
      type: 'out',
      category: 'Obat & Vitamin',
      date: daysAgo(35),
      party: 'Apotek Ikan',
      item: 'Obat',
      qty: 1,
      total: 90000,
    },
  ],
  users: [
    {
      id: 'u_demo',
      name: 'Customer Demo',
      username: 'demo',
      pw: '6febae0b4cf9efc60484ccfa6c3903d6ed76f091535557089074ba87a82ee70c',
    },
  ],
  orders: [
    {
      id: 'o1',
      no: 'INV-DEMO-0001',
      customerId: 'u_demo',
      customerName: 'Customer Demo',
      phone: '081200000000',
      address: 'Jl. Contoh No. 1, Bengkulu',
      items: [{ strain: 'Albino Full Red (AFR)', qty: 2, price: 150000, cost: 90000 }],
      subtotal: 300000,
      discount: 0,
      coupon: '',
      shipping: { name: 'Kurir lokal Bengkulu', fee: 15000 },
      total: 315000,
      payMethod: { type: 'transfer', label: 'Transfer Bank' },
      payStatus: 'Lunas',
      proof: null,
      status: 'Selesai',
      courier: 'Kurir lokal',
      resi: '-',
      note: '',
      date: daysAgo(8),
      paidAt: daysAgo(8),
      accountId: 'bank',
      history: [
        { t: daysAgo(8), msg: 'Pesanan dibuat' },
        { t: daysAgo(8), msg: 'Pembayaran diverifikasi: Lunas' },
      ],
    },
    {
      id: 'o2',
      no: 'INV-DEMO-0002',
      customerId: 'u_demo',
      customerName: 'Customer Demo',
      phone: '081200000000',
      address: '',
      items: [{ strain: 'Blue Grass', qty: 1, price: 120000, cost: 70000 }],
      subtotal: 120000,
      discount: 0,
      coupon: '',
      shipping: { name: 'Ambil di tempat', fee: 0 },
      total: 120000,
      payMethod: { type: 'qris', label: 'QRIS' },
      payStatus: 'Menunggu verifikasi',
      proof: null,
      status: 'Baru',
      courier: '',
      resi: '',
      note: 'Ambil hari Sabtu',
      date: daysAgo(1),
      history: [{ t: daysAgo(1), msg: 'Pesanan dibuat' }],
    },
  ],
});

export function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
export function exportCSV(name, rows) {
  if (!rows.length) return alert('Tidak ada data');
  const keys = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\ufeff' + [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
  download(name + '.csv', csv, 'text/csv;charset=utf-8');
}
export const backupJSON = (data) =>
  download(`bencoleen-backup-${today()}.json`, JSON.stringify(data), 'application/json');
export const readJSON = (file) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        res(JSON.parse(r.result));
      } catch (e) {
        rej(e);
      }
    };
    r.onerror = rej;
    r.readAsText(file);
  });

// Hapus semua data aplikasi (khusus mode demo)
export const resetAllData = () => {
  Object.keys(localStorage)
    .filter((k) => k.startsWith('bg_'))
    .forEach((k) => localStorage.removeItem(k));
  location.reload();
};
// Perkiraan pemakaian penyimpanan browser (batas umum sekitar 5 juta karakter)
export const storageInfo = () => {
  let chars = 0;
  Object.keys(localStorage)
    .filter((k) => k.startsWith('bg_'))
    .forEach((k) => {
      chars += k.length + (localStorage.getItem(k) || '').length;
    });
  const limit = 5_000_000;
  return { chars, limit, pct: Math.min(100, Math.round((chars / limit) * 100)), mb: (chars / 1_048_576).toFixed(2) };
};

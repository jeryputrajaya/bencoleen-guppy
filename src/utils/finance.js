import { alive } from './storage';
import { normalizeOrder } from './orders';

export const defaultAccounts = () => [
  { id: 'kas', name: 'Kas Tunai', opening: 0 },
  { id: 'bank', name: 'Rekening Bank', opening: 0 },
  { id: 'ewallet', name: 'E-Wallet / QRIS', opening: 0 },
];
export const IN_CATS = ['Penjualan', 'Ongkir Diterima', 'Pendapatan Lain'];
export const OUT_CATS = [
  'Pakan',
  'Artemia & Pakan Hidup',
  'Obat & Vitamin',
  'Listrik',
  'Air & Perlengkapan Akuarium',
  'Peralatan',
  'Kemasan',
  'Ongkos Kirim',
  'Upah',
  'Sewa',
  'Pembelian Indukan',
  'Lainnya',
];

// Transaksi lama belum punya akun/kategori: beri nilai bawaan
export const fx = (t) => ({
  ...t,
  accountId: t.accountId || 'kas',
  category: t.category || (t.type === 'in' ? 'Penjualan' : 'Lainnya'),
});

export function balances(accounts, tx) {
  const b = {};
  accounts.forEach((a) => {
    b[a.id] = +a.opening || 0;
  });
  tx.map(fx).forEach((t) => {
    const n = +t.total || 0;
    if (t.type === 'in') b[t.accountId] = (b[t.accountId] || 0) + n;
    else if (t.type === 'out') b[t.accountId] = (b[t.accountId] || 0) - n;
    else if (t.type === 'transfer') {
      b[t.accountId] = (b[t.accountId] || 0) - n;
      b[t.toAccountId] = (b[t.toAccountId] || 0) + n;
    }
  });
  return b;
}

const f = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function periodRange(p) {
  const n = new Date(),
    y = n.getFullYear(),
    m = n.getMonth();
  if (p === 'bulan') return [f(new Date(y, m, 1)), f(new Date(y, m + 1, 0))];
  if (p === 'lalu') return [f(new Date(y, m - 1, 1)), f(new Date(y, m, 0))];
  if (p === '3bulan') return [f(new Date(y, m - 2, 1)), f(new Date(y, m + 1, 0))];
  if (p === 'tahun') return [`${y}-01-01`, `${y}-12-31`];
  return ['0000-01-01', '9999-12-31'];
}

// ---------- Hitungan laporan (fungsi murni, mudah diuji) ----------

// Jumlahkan total transaksi menurut jenis ('in' atau 'out')
export const sumByType = (list, type) => list.filter((t) => t.type === type).reduce((s, t) => s + +t.total, 0);

// Total per kategori, diurutkan dari yang terbesar: [['Pakan', 200000], ...]
export function totalsByCategory(list, type) {
  const m = {};
  list
    .filter((t) => t.type === type)
    .forEach((t) => {
      m[t.category] = (m[t.category] || 0) + +t.total;
    });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

// Total pembelian indukan / ikan pada daftar transaksi
export const fishPurchases = (list) =>
  list.filter((t) => t.type === 'out' && t.category === 'Pembelian Indukan').reduce((n, t) => n + +t.total, 0);

// Perkiraan nilai stok ikan hidup = (ikan hidup / 2 pasang) x HPP per pasang
export const stockValue = (batches, strains) =>
  batches
    .filter((b) => !b.sold)
    .reduce((n, b) => n + (alive(b) / 2) * (+strains.find((x) => x.name === b.strain)?.cost || 0), 0);

// Sisa piutang atau hutang yang belum dibayar
export const outstanding = (debts, kind) =>
  debts.filter((d) => d.kind === kind).reduce((s, d) => s + d.amount - d.paid, 0);

// Penjualan dan margin per strain dari pesanan Lunas pada rentang tanggal [from, to]
export function strainSales(orders, from, to) {
  const m = {};
  orders
    .map(normalizeOrder)
    .filter((o) => o.payStatus === 'Lunas' && (o.paidAt || o.date) >= from && (o.paidAt || o.date) <= to)
    .forEach((o) =>
      o.items.forEach((i) => {
        const r = m[i.strain] || (m[i.strain] = { Strain: i.strain, Terjual_pasang: 0, Omzet: 0, HPP: 0 });
        r.Terjual_pasang += i.qty;
        r.Omzet += i.price * i.qty;
        r.HPP += (i.cost || 0) * i.qty;
      }),
    );
  return Object.values(m)
    .map((r) => ({
      ...r,
      Laba_kotor: r.Omzet - r.HPP,
      Margin_persen: r.Omzet ? Math.round(((r.Omzet - r.HPP) / r.Omzet) * 100) : 0,
    }))
    .sort((a, b) => b.Omzet - a.Omzet);
}

// Arus kas per bulan (transfer antar akun tidak dihitung), bulan terbaru di atas
export function monthlyCashflow(list) {
  const m = {};
  list.forEach((t) => {
    if (t.type === 'transfer') return;
    const k = t.date.slice(0, 7);
    const r = m[k] || (m[k] = { Bulan: k, Masuk: 0, Keluar: 0 });
    if (t.type === 'in') r.Masuk += +t.total;
    else r.Keluar += +t.total;
  });
  return Object.values(m)
    .sort((a, b) => b.Bulan.localeCompare(a.Bulan))
    .map((r) => ({ ...r, Netto: r.Masuk - r.Keluar }));
}

// "Setel saldo sebenarnya": koreksi lewat saldo awal agar laba dan laporan tidak berubah
export const adjustOpening = (accounts, accountId, actual, currentBalance) =>
  accounts.map((a) =>
    a.id === accountId ? { ...a, opening: (+a.opening || 0) + (actual - (currentBalance || 0)) } : a,
  );

// Isian awal formulir transaksi baru
export const newTxDraft = (type, accounts, date) => ({
  type,
  date,
  accountId: accounts[0]?.id || 'kas',
  toAccountId: accounts[1]?.id || '',
  category: type === 'in' ? 'Penjualan' : 'Pakan',
  party: '',
  item: '',
  qty: 1,
  total: '',
  note: '',
});

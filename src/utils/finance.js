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

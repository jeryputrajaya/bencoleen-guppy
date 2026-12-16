import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bell, Fish, Baby, PackageCheck, TrendingUp, ShoppingBag, Wallet } from 'lucide-react';
import { alive, ageDays, status, rupiah, monthOf } from '../utils/storage';
import { balances } from '../utils/finance';
import { card } from './ui';

export default function Dashboard({ batches, tx, orders = [], accounts = [] }) {
  const ym = monthOf(new Date());
  const active = batches.filter((b) => status(b) !== 'Terjual/Habis');
  const pop = active.reduce((s, b) => s + alive(b), 0);
  const born = batches.filter((b) => b.birth.startsWith(ym)).reduce((s, b) => s + b.count, 0);
  const ready = batches.filter((b) => status(b) === 'Siap Jual').length;
  const sumTx = (ty, k) => tx.filter((t) => t.type === ty && t.date.startsWith(k)).reduce((s, t) => s + +t.total, 0);
  const inc = sumTx('in', ym),
    out = sumTx('out', ym);
  const months = [...Array(6)].map((_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (5 - i));
    const k = monthOf(d);
    return { bulan: k, Pemasukan: sumTx('in', k), Pengeluaran: sumTx('out', k) };
  });
  const popData = active.map((b) => ({ batch: b.code, Hidup: alive(b) }));
  const notif = active
    .map((b) => {
      const a = ageDays(b.birth);
      if (a >= 90)
        return {
          t: `${b.code} (${b.strain}) berusia ${a} hari — siap jual / jadikan indukan`,
          c: 'text-green-700 bg-green-50',
        };
      if (a >= 30 && !b.sorted)
        return { t: `${b.code} (${b.strain}) berusia ${a} hari — waktunya sortir`, c: 'text-orange-700 bg-orange-50' };
      return null;
    })
    .filter(Boolean);
  const saldo = Object.values(balances(accounts, tx)).reduce((t, v) => t + v, 0);
  const newOrd = orders.filter((o) => o.status === 'Baru').length;
  const verif = orders.filter((o) => o.payStatus === 'Menunggu verifikasi').length;
  const K = [
    ['Populasi Hidup', pop + ' ekor', Fish, 'text-cyan-600'],
    ['Lahir Bulan Ini', born + ' ekor', Baby, 'text-blue-600'],
    ['Batch Siap Jual', ready, PackageCheck, 'text-green-600'],
    ['Laba Bersih Bulan Ini', rupiah(inc - out), TrendingUp, 'text-teal-600'],
    ['Pesanan Baru', newOrd + (verif ? ` (${verif} cek bayar)` : ''), ShoppingBag, 'text-orange-500'],
    ['Saldo Semua Akun', rupiah(saldo), Wallet, 'text-cyan-600'],
  ];
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {K.map(([l, v, I, c]) => (
          <div key={l} className={card}>
            <I className={c} size={22} />
            <div className="text-xs text-slate-500 mt-2">{l}</div>
            <div className="font-bold text-lg">{v}</div>
          </div>
        ))}
      </div>
      <div className={card + ' text-sm'}>
        Omzet bulan ini: <b>{rupiah(inc)}</b> · Pengeluaran: <b>{rupiah(out)}</b>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={card}>
          <h3 className="font-semibold mb-2 text-sm">Populasi per Batch</h3>
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={popData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="batch" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="Hidup" fill="#0891b2" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className={card}>
          <h3 className="font-semibold mb-2 text-sm">Pemasukan vs Pengeluaran</h3>
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={months}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="bulan" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v) => rupiah(v)} />
                <Legend />
                <Bar dataKey="Pemasukan" fill="#0d9488" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Pengeluaran" fill="#f97316" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      <div className={card}>
        <h3 className="font-semibold mb-2 text-sm flex items-center gap-2">
          <Bell size={16} />
          Pengingat
        </h3>
        {notif.length ? (
          notif.map((n, i) => (
            <div key={i} className={`text-sm p-2 rounded-lg mb-2 ${n.c}`}>
              {n.t}
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">Tidak ada pengingat.</p>
        )}
      </div>
    </div>
  );
}

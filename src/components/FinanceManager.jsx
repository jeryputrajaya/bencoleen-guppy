import { useMemo, useState } from 'react';
import { Plus, Trash2, FileDown, Pencil, Wallet } from 'lucide-react';
import { uid, today, rupiah, exportCSV, alive } from '../utils/storage';
import { IN_CATS, OUT_CATS, fx, balances, periodRange } from '../utils/finance';
import { normalizeOrder } from '../utils/orders';
import { Modal, Field, inp, btn, btn2, card, SearchBar } from './ui';

const TABS = [
  ['ringkasan', 'Ringkasan'],
  ['transaksi', 'Transaksi'],
  ['akun', 'Akun'],
  ['utang', 'Piutang & Hutang'],
  ['laporan', 'Laporan'],
];
const PERIODS = [
  ['bulan', 'Bulan ini'],
  ['lalu', 'Bulan lalu'],
  ['3bulan', '3 bulan'],
  ['tahun', 'Tahun ini'],
  ['semua', 'Semua'],
];
const sum = (arr, ty) => arr.filter((t) => t.type === ty).reduce((s, t) => s + +t.total, 0);
const CatBars = ({ rows, color }) => {
  const max = rows[0]?.[1] || 1;
  return rows.length ? (
    rows.map(([k, v]) => (
      <div key={k} className="mb-2">
        <div className="flex justify-between text-sm">
          <span>{k}</span>
          <b>{rupiah(v)}</b>
        </div>
        <div className="h-2 bg-slate-100 rounded-full">
          <div className={`h-2 rounded-full ${color}`} style={{ width: (v / max) * 100 + '%' }} />
        </div>
      </div>
    ))
  ) : (
    <p className="text-sm text-slate-500">Belum ada data pada periode ini.</p>
  );
};

export default function FinanceManager({
  tx,
  setTx,
  accounts,
  setAccounts,
  debts,
  setDebts,
  orders,
  strains = [],
  batches = [],
}) {
  const [tab, setTab] = useState('ringkasan');
  const [per, setPer] = useState('bulan');
  const [q, setQ] = useState('');
  const [fType, setFType] = useState('');
  const [fAcc, setFAcc] = useState('');
  const [form, setForm] = useState(null);
  const [dform, setDform] = useState(null);
  const [pay, setPay] = useState(null);
  const [accForm, setAccForm] = useState(null);
  const [setBal, setSetBal] = useState(null);

  const [from, to] = periodRange(per);
  const all = useMemo(() => tx.map(fx), [tx]);
  const inP = all.filter((t) => t.date >= from && t.date <= to);
  const income = sum(inP, 'in'),
    expense = sum(inP, 'out');
  const bal = balances(accounts, tx);
  const totalBal = Object.values(bal).reduce((s, v) => s + v, 0);
  const accName = (id) => accounts.find((a) => a.id === id)?.name || '(akun dihapus)';
  const byCat = (ty) => {
    const m = {};
    inP
      .filter((t) => t.type === ty)
      .forEach((t) => {
        m[t.category] = (m[t.category] || 0) + +t.total;
      });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  };
  const fishBuy = inP
    .filter((t) => t.type === 'out' && t.category === 'Pembelian Indukan')
    .reduce((n, t) => n + +t.total, 0);
  const stockValue = batches
    .filter((b) => !b.sold)
    .reduce((n, b) => n + (alive(b) / 2) * (+strains.find((x) => x.name === b.strain)?.cost || 0), 0);
  const saveBal = () => {
    const actual = +setBal.actual;
    if (isNaN(actual) || setBal.actual === '') return alert('Isi saldo sebenarnya');
    setAccounts(
      accounts.map((a) =>
        a.id === setBal.acc.id ? { ...a, opening: (+a.opening || 0) + (actual - (bal[a.id] || 0)) } : a,
      ),
    );
    setSetBal(null);
  };
  const outstanding = (k) => debts.filter((d) => d.kind === k).reduce((s, d) => s + d.amount - d.paid, 0);

  const strainRows = useMemo(() => {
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
  }, [orders, from, to]);
  const monthly = useMemo(() => {
    const m = {};
    all.forEach((t) => {
      if (t.type === 'transfer') return;
      const k = t.date.slice(0, 7);
      const r = m[k] || (m[k] = { Bulan: k, Masuk: 0, Keluar: 0 });
      if (t.type === 'in') r.Masuk += +t.total;
      else r.Keluar += +t.total;
    });
    return Object.values(m)
      .sort((a, b) => b.Bulan.localeCompare(a.Bulan))
      .map((r) => ({ ...r, Netto: r.Masuk - r.Keluar }));
  }, [all]);

  const newTx = (type = 'out') =>
    setForm({
      type,
      date: today(),
      accountId: accounts[0]?.id || 'kas',
      toAccountId: accounts[1]?.id || '',
      category: type === 'in' ? 'Penjualan' : 'Pakan',
      party: '',
      item: '',
      qty: 1,
      total: '',
      note: '',
    });
  const setType = (type) =>
    setForm({ ...form, type, category: type === 'in' ? IN_CATS[0] : type === 'out' ? OUT_CATS[0] : '' });
  const saveTx = () => {
    const f = form;
    if (!(+f.total > 0)) return alert('Nominal harus lebih dari 0');
    if (f.type === 'transfer' && f.accountId === f.toAccountId) return alert('Akun asal dan tujuan harus berbeda');
    if (f.type !== 'transfer' && !f.item.trim()) return alert('Keterangan wajib diisi');
    const rec = {
      ...f,
      total: +f.total,
      qty: +f.qty || 1,
      item: f.type === 'transfer' ? f.item || 'Transfer antar akun' : f.item,
    };
    setTx(f.id ? tx.map((t) => (t.id === f.id ? rec : t)) : [...tx, { ...rec, id: uid() }]);
    setForm(null);
  };
  const list = all
    .filter(
      (t) =>
        (t.item + t.party + t.category).toLowerCase().includes(q.toLowerCase()) &&
        (!fType || t.type === fType) &&
        (!fAcc || t.accountId === fAcc || t.toAccountId === fAcc) &&
        t.date >= from &&
        t.date <= to,
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const exportTx = () =>
    exportCSV(
      'transaksi-keuangan',
      list.map((t) => ({
        Tanggal: t.date,
        Jenis: t.type === 'in' ? 'Pemasukan' : t.type === 'out' ? 'Pengeluaran' : 'Transfer',
        Akun: accName(t.accountId),
        Akun_Tujuan: t.type === 'transfer' ? accName(t.toAccountId) : '',
        Kategori: t.category,
        Pihak: t.party,
        Keterangan: t.item,
        Jumlah: t.qty,
        Total: t.total,
      })),
    );

  const saveDebt = () => {
    if (!dform.party.trim() || !(+dform.amount > 0)) return alert('Nama pihak dan nominal wajib diisi');
    setDebts([
      ...debts,
      {
        id: uid(),
        kind: dform.kind,
        party: dform.party,
        amount: +dform.amount,
        paid: 0,
        due: dform.due,
        note: dform.note,
        date: today(),
      },
    ]);
    setDform(null);
  };
  const savePay = () => {
    const d = pay.debt,
      amt = Math.min(+pay.amount || 0, d.amount - d.paid);
    if (amt <= 0) return;
    setTx([
      ...tx,
      {
        id: uid(),
        type: d.kind === 'piutang' ? 'in' : 'out',
        date: today(),
        accountId: pay.accountId,
        category: d.kind === 'piutang' ? 'Penjualan' : 'Lainnya',
        party: d.party,
        item: `Pelunasan ${d.kind}: ${d.note || d.party}`,
        qty: 1,
        total: amt,
        ref: d.id,
      },
    ]);
    setDebts(debts.map((x) => (x.id === d.id ? { ...x, paid: x.paid + amt } : x)));
    setPay(null);
  };
  const saveAcc = () => {
    if (!accForm.name.trim()) return alert('Nama akun wajib diisi');
    setAccounts(
      accForm.id
        ? accounts.map((a) => (a.id === accForm.id ? { ...accForm, opening: +accForm.opening || 0 } : a))
        : [...accounts, { id: uid(), name: accForm.name, opening: +accForm.opening || 0 }],
    );
    setAccForm(null);
  };
  const delAcc = (a) => {
    if (all.some((t) => t.accountId === a.id || t.toAccountId === a.id))
      return alert('Akun ini sudah dipakai transaksi, tidak bisa dihapus.');
    if (confirm(`Hapus akun ${a.name}?`)) setAccounts(accounts.filter((x) => x.id !== a.id));
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl font-bold">Keuangan</h1>
        <div className="flex gap-2">
          <button
            className={btn}
            onClick={() => {
              setTab('transaksi');
              newTx('in');
            }}
          >
            <Plus size={16} />
            Pemasukan
          </button>
          <button
            className={btn2}
            onClick={() => {
              setTab('transaksi');
              newTx('out');
            }}
          >
            <Plus size={16} />
            Pengeluaran
          </button>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-2 rounded-xl text-sm whitespace-nowrap ${tab === k ? 'bg-cyan-600 text-white' : 'bg-white'}`}
          >
            {l}
          </button>
        ))}
      </div>
      {['ringkasan', 'transaksi', 'laporan'].includes(tab) && (
        <div className="flex gap-1 flex-wrap">
          {PERIODS.map(([k, l]) => (
            <button
              key={k}
              onClick={() => setPer(k)}
              className={`px-3 py-1.5 rounded-full text-xs ${per === k ? 'bg-teal-600 text-white' : 'bg-white border'}`}
            >
              {l}
            </button>
          ))}
        </div>
      )}

      {tab === 'ringkasan' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={card}>
              <div className="text-xs text-slate-500">Pemasukan</div>
              <b className="text-teal-600 text-lg">{rupiah(income)}</b>
            </div>
            <div className={card}>
              <div className="text-xs text-slate-500">Pengeluaran</div>
              <b className="text-orange-600 text-lg">{rupiah(expense)}</b>
            </div>
            <div className={card}>
              <div className="text-xs text-slate-500">Laba bersih</div>
              <b className={`text-lg ${income - expense < 0 ? 'text-red-600' : ''}`}>{rupiah(income - expense)}</b>
            </div>
            <div className={card}>
              <div className="text-xs text-slate-500">Total saldo semua akun</div>
              <b className="text-lg">{rupiah(totalBal)}</b>
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-3">
            {accounts.map((a) => (
              <div key={a.id} className={card + ' flex items-center gap-3'}>
                <Wallet className="text-cyan-600" />
                <div className="flex-1">
                  <div className="text-sm">{a.name}</div>
                  <b>{rupiah(bal[a.id])}</b>
                </div>
                <button className={btn2} onClick={() => setSetBal({ acc: a, actual: String(bal[a.id] || 0) })}>
                  <Pencil size={14} />
                  Setel saldo
                </button>
              </div>
            ))}
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <div className={card}>
              <h3 className="font-semibold mb-3 text-sm">Pengeluaran per kategori</h3>
              <CatBars rows={byCat('out')} color="bg-orange-400" />
            </div>
            <div className={card}>
              <h3 className="font-semibold mb-3 text-sm">Pemasukan per kategori</h3>
              <CatBars rows={byCat('in')} color="bg-teal-500" />
            </div>
          </div>
          <div className={card}>
            <h3 className="font-semibold mb-3 text-sm">Modal ikan</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-slate-500">Pembelian ikan / indukan (periode ini)</div>
                <b className="text-lg">{rupiah(fishBuy)}</b>
              </div>
              <div>
                <div className="text-xs text-slate-500">Nilai stok ikan hidup (berdasarkan HPP)</div>
                <b className="text-lg">{rupiah(stockValue)}</b>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Catat pembelian lewat Pengeluaran dengan kategori <b>Pembelian Indukan</b>. Isi <b>HPP / pasang</b> tiap
              strain di menu Katalog (Edit) agar nilai stok terhitung.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className={card}>
              <div className="text-xs text-slate-500">Piutang (belum dibayar customer)</div>
              <b className="text-lg">{rupiah(outstanding('piutang'))}</b>
            </div>
            <div className={card}>
              <div className="text-xs text-slate-500">Hutang (belum Anda bayar)</div>
              <b className="text-lg">{rupiah(outstanding('hutang'))}</b>
            </div>
          </div>
        </>
      )}

      {tab === 'transaksi' && (
        <>
          <div className="flex flex-col md:flex-row gap-2">
            <SearchBar value={q} onChange={setQ} placeholder="Cari keterangan / pihak / kategori..." />
            <select className={inp + ' !mt-0 md:!w-auto'} value={fType} onChange={(e) => setFType(e.target.value)}>
              <option value="">Semua jenis</option>
              <option value="in">Pemasukan</option>
              <option value="out">Pengeluaran</option>
              <option value="transfer">Transfer</option>
            </select>
            <select className={inp + ' !mt-0 md:!w-auto'} value={fAcc} onChange={(e) => setFAcc(e.target.value)}>
              <option value="">Semua akun</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button className={btn2} onClick={exportTx}>
              <FileDown size={16} />
              CSV
            </button>
          </div>
          <div className={card + ' !p-0 divide-y'}>
            {list.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-3 text-sm gap-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {t.item}
                    {t.qty > 1 ? <span className="text-slate-400"> ×{t.qty}</span> : null}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t.date} ·{' '}
                    {t.type === 'transfer'
                      ? `${accName(t.accountId)} → ${accName(t.toAccountId)}`
                      : `${t.category} · ${accName(t.accountId)}`}
                    {t.party ? ` · ${t.party}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <b
                    className={
                      t.type === 'in' ? 'text-teal-600' : t.type === 'out' ? 'text-orange-600' : 'text-slate-600'
                    }
                  >
                    {t.type === 'in' ? '+' : t.type === 'out' ? '-' : '⇄'}
                    {rupiah(t.total)}
                  </b>
                  <button onClick={() => setForm({ ...t })} className="text-slate-400" aria-label="Edit">
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => confirm('Hapus transaksi?') && setTx(tx.filter((x) => x.id !== t.id))}
                    className="text-slate-400"
                    aria-label="Hapus"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            {!list.length && (
              <p className="p-4 text-sm text-slate-500">Tidak ada transaksi pada periode dan filter ini.</p>
            )}
          </div>
          <button className={btn2} onClick={() => newTx('transfer')}>
            Transfer antar akun
          </button>
        </>
      )}

      {tab === 'akun' && (
        <>
          <div className="grid md:grid-cols-2 gap-3">
            {accounts.map((a) => (
              <div key={a.id} className={card}>
                <div className="flex justify-between">
                  <div className="font-semibold">{a.name}</div>
                  <div className="flex gap-2 text-slate-400">
                    <button onClick={() => setAccForm({ ...a })}>
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => delAcc(a)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="text-2xl font-bold mt-1">{rupiah(bal[a.id])}</div>
                <div className="text-xs text-slate-500">Saldo awal {rupiah(a.opening)}</div>
                <button
                  className={btn2 + ' mt-3'}
                  onClick={() => setSetBal({ acc: a, actual: String(bal[a.id] || 0) })}
                >
                  <Pencil size={14} />
                  Setel saldo sebenarnya
                </button>
              </div>
            ))}
          </div>
          <button className={btn} onClick={() => setAccForm({ name: '', opening: 0 })}>
            <Plus size={16} />
            Tambah akun
          </button>
          <p className="text-xs text-slate-500">
            Isi saldo awal sesuai uang yang ada saat Anda mulai memakai aplikasi, agar saldo di sini cocok dengan kas
            dan rekening asli.
          </p>
        </>
      )}

      {tab === 'utang' && (
        <>
          <div className="flex gap-2">
            <button
              className={btn}
              onClick={() => setDform({ kind: 'piutang', party: '', amount: '', due: '', note: '' })}
            >
              <Plus size={16} />
              Piutang
            </button>
            <button
              className={btn2}
              onClick={() => setDform({ kind: 'hutang', party: '', amount: '', due: '', note: '' })}
            >
              <Plus size={16} />
              Hutang
            </button>
          </div>
          <div className={card + ' !p-0 divide-y'}>
            {debts.map((d) => {
              const rest = d.amount - d.paid;
              return (
                <div key={d.id} className="p-3 text-sm flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">
                      {d.kind === 'piutang' ? 'Piutang' : 'Hutang'} · {d.party}
                    </div>
                    <div className="text-xs text-slate-500">
                      {d.note || '-'}
                      {d.due ? ` · jatuh tempo ${d.due}` : ''}
                      {d.due && rest > 0 && d.due < today() ? ' · TERLAMBAT' : ''}
                    </div>
                    <div className="text-xs">
                      Total {rupiah(d.amount)} · Terbayar {rupiah(d.paid)} · <b>Sisa {rupiah(rest)}</b>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {rest > 0 ? (
                      <button
                        className={btn2}
                        onClick={() => setPay({ debt: d, amount: rest, accountId: accounts[0]?.id })}
                      >
                        {d.kind === 'piutang' ? 'Terima' : 'Bayar'}
                      </button>
                    ) : (
                      <span className="text-green-600 text-xs self-center">Lunas</span>
                    )}
                    <button
                      className="text-slate-400"
                      onClick={() => confirm('Hapus catatan?') && setDebts(debts.filter((x) => x.id !== d.id))}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
            {!debts.length && <p className="p-4 text-sm text-slate-500">Belum ada catatan piutang atau hutang.</p>}
          </div>
        </>
      )}

      {tab === 'laporan' && (
        <>
          <div className={card}>
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-semibold">Laporan Laba Rugi (basis kas)</h3>
              <span className="text-xs text-slate-500">{per === 'semua' ? 'Semua periode' : `${from} s/d ${to}`}</span>
            </div>
            <div className="text-sm font-semibold text-teal-700 mb-1">Pendapatan</div>
            <CatBars rows={byCat('in')} color="bg-teal-500" />
            <div className="flex justify-between font-bold border-t pt-1 mb-3">
              <span>Total pendapatan</span>
              <span>{rupiah(income)}</span>
            </div>
            <div className="text-sm font-semibold text-orange-700 mb-1">Beban</div>
            <CatBars rows={byCat('out')} color="bg-orange-400" />
            <div className="flex justify-between font-bold border-t pt-1 mb-3">
              <span>Total beban</span>
              <span>{rupiah(expense)}</span>
            </div>
            <div
              className={`flex justify-between font-bold text-lg border-t-2 pt-2 ${income - expense < 0 ? 'text-red-600' : 'text-teal-700'}`}
            >
              <span>Laba bersih</span>
              <span>{rupiah(income - expense)}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Margin bersih: {income ? Math.round(((income - expense) / income) * 100) : 0}%
            </div>
          </div>
          <div className={card}>
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-semibold">Penjualan & margin per strain</h3>
              <button className={btn2} onClick={() => exportCSV('laporan-per-strain', strainRows)}>
                <FileDown size={14} />
                CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="py-1">Strain</th>
                    <th>Pasang</th>
                    <th>Omzet</th>
                    <th>HPP</th>
                    <th>Laba kotor</th>
                    <th>Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {strainRows.map((r) => (
                    <tr key={r.Strain} className="border-b">
                      <td className="py-1">{r.Strain}</td>
                      <td>{r.Terjual_pasang}</td>
                      <td>{rupiah(r.Omzet)}</td>
                      <td>{rupiah(r.HPP)}</td>
                      <td>{rupiah(r.Laba_kotor)}</td>
                      <td>{r.Margin_persen}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!strainRows.length && (
              <p className="text-sm text-slate-500 mt-2">
                Belum ada pesanan lunas pada periode ini. Isi HPP per pasang di menu Katalog agar margin terhitung.
              </p>
            )}
          </div>
          <div className={card}>
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-semibold">Arus kas bulanan</h3>
              <button className={btn2} onClick={() => exportCSV('arus-kas-bulanan', monthly)}>
                <FileDown size={14} />
                CSV
              </button>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-1">Bulan</th>
                  <th>Masuk</th>
                  <th>Keluar</th>
                  <th>Netto</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((r) => (
                  <tr key={r.Bulan} className="border-b">
                    <td className="py-1">{r.Bulan}</td>
                    <td>{rupiah(r.Masuk)}</td>
                    <td>{rupiah(r.Keluar)}</td>
                    <td className={r.Netto < 0 ? 'text-red-600' : ''}>{rupiah(r.Netto)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {form && (
        <Modal
          title={
            form.id
              ? 'Edit Transaksi'
              : form.type === 'in'
                ? 'Catat Pemasukan'
                : form.type === 'out'
                  ? 'Catat Pengeluaran'
                  : 'Transfer Antar Akun'
          }
          onClose={() => setForm(null)}
        >
          <div className="flex gap-2 mb-3">
            {[
              ['in', 'Pemasukan'],
              ['out', 'Pengeluaran'],
              ['transfer', 'Transfer'],
            ].map(([k, l]) => (
              <button
                key={k}
                onClick={() => setType(k)}
                className={`flex-1 rounded-xl py-2 text-sm ${form.type === k ? 'bg-cyan-600 text-white' : 'bg-slate-100'}`}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Tanggal">
              <input type="date" className={inp} value={form.date} onChange={set('date')} />
            </Field>
            <Field label={form.type === 'transfer' ? 'Dari akun' : 'Akun'}>
              <select className={inp} value={form.accountId} onChange={set('accountId')}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {form.type === 'transfer' ? (
            <Field label="Ke akun">
              <select className={inp} value={form.toAccountId} onChange={set('toAccountId')}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <>
              <Field label="Kategori">
                <select className={inp} value={form.category} onChange={set('category')}>
                  {(form.type === 'in' ? IN_CATS : OUT_CATS).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label={form.type === 'in' ? 'Pembeli' : 'Toko / pihak'}>
                  <input className={inp} value={form.party} onChange={set('party')} />
                </Field>
                <Field label="Jumlah">
                  <input type="number" className={inp} value={form.qty} onChange={set('qty')} />
                </Field>
              </div>
              <Field label="Keterangan">
                <input
                  className={inp}
                  value={form.item}
                  onChange={set('item')}
                  placeholder={form.type === 'in' ? 'mis. Penjualan AFR 3 pasang' : 'mis. Pakan Hikari 500 gr'}
                />
              </Field>
            </>
          )}
          <Field label="Nominal total (Rp)">
            <input type="number" className={inp} value={form.total} onChange={set('total')} />
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={saveTx}>
            Simpan
          </button>
        </Modal>
      )}
      {dform && (
        <Modal title={dform.kind === 'piutang' ? 'Catat Piutang' : 'Catat Hutang'} onClose={() => setDform(null)}>
          <Field label={dform.kind === 'piutang' ? 'Nama customer' : 'Nama pemberi hutang / toko'}>
            <input
              className={inp}
              value={dform.party}
              onChange={(e) => setDform({ ...dform, party: e.target.value })}
            />
          </Field>
          <Field label="Nominal (Rp)">
            <input
              type="number"
              className={inp}
              value={dform.amount}
              onChange={(e) => setDform({ ...dform, amount: e.target.value })}
            />
          </Field>
          <Field label="Jatuh tempo (opsional)">
            <input
              type="date"
              className={inp}
              value={dform.due}
              onChange={(e) => setDform({ ...dform, due: e.target.value })}
            />
          </Field>
          <Field label="Catatan">
            <input className={inp} value={dform.note} onChange={(e) => setDform({ ...dform, note: e.target.value })} />
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={saveDebt}>
            Simpan
          </button>
        </Modal>
      )}
      {pay && (
        <Modal title={pay.debt.kind === 'piutang' ? 'Terima pembayaran' : 'Bayar hutang'} onClose={() => setPay(null)}>
          <Field label="Nominal (Rp)">
            <input
              type="number"
              className={inp}
              value={pay.amount}
              onChange={(e) => setPay({ ...pay, amount: e.target.value })}
            />
          </Field>
          <Field label="Akun">
            <select
              className={inp}
              value={pay.accountId}
              onChange={(e) => setPay({ ...pay, accountId: e.target.value })}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={savePay}>
            Simpan dan catat di transaksi
          </button>
        </Modal>
      )}
      {setBal && (
        <Modal title={`Setel saldo: ${setBal.acc.name}`} onClose={() => setSetBal(null)}>
          <p className="text-sm text-slate-600 mb-3">
            Saldo di aplikasi sekarang: <b>{rupiah(bal[setBal.acc.id])}</b>
          </p>
          <Field label="Saldo sebenarnya (Rp)">
            <input
              type="number"
              className={inp}
              value={setBal.actual}
              onChange={(e) => setSetBal({ ...setBal, actual: e.target.value })}
            />
          </Field>
          {setBal.actual !== '' && (
            <p className="text-xs text-slate-500 mb-3">
              Selisih yang dikoreksi: <b>{rupiah((+setBal.actual || 0) - (bal[setBal.acc.id] || 0))}</b>. Koreksi
              dilakukan lewat saldo awal, sehingga laba dan laporan tidak berubah.
            </p>
          )}
          <button className={btn + ' w-full justify-center'} onClick={saveBal}>
            Simpan saldo
          </button>
        </Modal>
      )}
      {accForm && (
        <Modal title={accForm.id ? 'Edit Akun' : 'Tambah Akun'} onClose={() => setAccForm(null)}>
          <Field label="Nama akun">
            <input
              className={inp}
              value={accForm.name}
              onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
              placeholder="mis. BCA, DANA, Kas Kecil"
            />
          </Field>
          <Field label="Saldo awal (Rp)">
            <input
              type="number"
              className={inp}
              value={accForm.opening}
              onChange={(e) => setAccForm({ ...accForm, opening: e.target.value })}
            />
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={saveAcc}>
            Simpan
          </button>
        </Modal>
      )}
    </div>
  );
}

import { useState } from 'react';
import { FileDown, Pencil, Trash2 } from 'lucide-react';
import { rupiah, exportCSV } from '../../utils/storage';
import { inp, btn2, card, SearchBar } from '../ui';

// Tab Transaksi: daftar, pencarian, filter, ekspor CSV. Formulir transaksi ada di TxModal.
export default function TransactionsTab({ all, from, to, accounts, accName, tx, setTx, onEdit, onTransfer }) {
  const [q, setQ] = useState('');
  const [fType, setFType] = useState('');
  const [fAcc, setFAcc] = useState('');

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

  return (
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
                className={t.type === 'in' ? 'text-teal-600' : t.type === 'out' ? 'text-orange-600' : 'text-slate-600'}
              >
                {t.type === 'in' ? '+' : t.type === 'out' ? '-' : '⇄'}
                {rupiah(t.total)}
              </b>
              <button onClick={() => onEdit(t)} className="text-slate-400" aria-label="Edit">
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
        {!list.length && <p className="p-4 text-sm text-slate-500">Tidak ada transaksi pada periode dan filter ini.</p>}
      </div>
      <button className={btn2} onClick={onTransfer}>
        Transfer antar akun
      </button>
    </>
  );
}

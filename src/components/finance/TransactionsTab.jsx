import { useState } from 'react';
import { FileDown, Pencil, Trash2 } from 'lucide-react';
import { rupiah, exportCSV } from '../../utils/storage';
import { inp, btn2, card, SearchBar } from '../ui';
import { useLanguage } from '../../i18n/index.jsx';

// Tab Transaksi: daftar, pencarian, filter, ekspor CSV. Formulir transaksi ada di TxModal.
export default function TransactionsTab({ all, from, to, accounts, accName, tx, setTx, onEdit, onTransfer }) {
  const { t } = useLanguage();
  const [q, setQ] = useState('');
  const [fType, setFType] = useState('');
  const [fAcc, setFAcc] = useState('');

  const list = all
    .filter(
      (row) =>
        (row.item + row.party + row.category).toLowerCase().includes(q.toLowerCase()) &&
        (!fType || row.type === fType) &&
        (!fAcc || row.accountId === fAcc || row.toAccountId === fAcc) &&
        row.date >= from &&
        row.date <= to,
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const exportTx = () =>
    exportCSV(
      'transaksi-keuangan',
      list.map((row) => ({
        Tanggal: row.date,
        Jenis: row.type === 'in' ? 'Pemasukan' : row.type === 'out' ? 'Pengeluaran' : 'Transfer',
        Akun: accName(row.accountId),
        Akun_Tujuan: row.type === 'transfer' ? accName(row.toAccountId) : '',
        Kategori: row.category,
        Pihak: row.party,
        Keterangan: row.item,
        Jumlah: row.qty,
        Total: row.total,
      })),
    );

  return (
    <>
      <div className="flex flex-col md:flex-row gap-2">
        <SearchBar value={q} onChange={setQ} placeholder={t('Cari keterangan / pihak / kategori...')} />
        <select className={inp + ' !mt-0 md:!w-auto'} value={fType} onChange={(e) => setFType(e.target.value)}>
          <option value="">{t('Semua jenis')}</option>
          <option value="in">{t('Pemasukan')}</option>
          <option value="out">{t('Pengeluaran')}</option>
          <option value="transfer">{t('Transfer')}</option>
        </select>
        <select className={inp + ' !mt-0 md:!w-auto'} value={fAcc} onChange={(e) => setFAcc(e.target.value)}>
          <option value="">{t('Semua akun')}</option>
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
        {list.map((row) => (
          <div key={row.id} className="flex items-center justify-between p-3 text-sm gap-2">
            <div className="min-w-0">
              <div className="font-medium truncate">
                {row.item}
                {row.qty > 1 ? <span className="text-slate-400"> ×{row.qty}</span> : null}
              </div>
              <div className="text-xs text-slate-500">
                {row.date} ·{' '}
                {row.type === 'transfer'
                  ? `${accName(row.accountId)} → ${accName(row.toAccountId)}`
                  : `${t(row.category)} · ${accName(row.accountId)}`}
                {row.party ? ` · ${row.party}` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <b
                className={
                  row.type === 'in' ? 'text-teal-600' : row.type === 'out' ? 'text-orange-600' : 'text-slate-600'
                }
              >
                {row.type === 'in' ? '+' : row.type === 'out' ? '-' : '⇄'}
                {rupiah(row.total)}
              </b>
              <button onClick={() => onEdit(row)} className="text-slate-400" aria-label={t('Edit')}>
                <Pencil size={15} />
              </button>
              <button
                onClick={() => confirm(t('Hapus transaksi?')) && setTx(tx.filter((x) => x.id !== row.id))}
                className="text-slate-400"
                aria-label={t('Hapus')}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
        {!list.length && (
          <p className="p-4 text-sm text-slate-500">{t('Tidak ada transaksi pada periode dan filter ini.')}</p>
        )}
      </div>
      <button className={btn2} onClick={onTransfer}>
        {t('Transfer antar akun')}
      </button>
    </>
  );
}

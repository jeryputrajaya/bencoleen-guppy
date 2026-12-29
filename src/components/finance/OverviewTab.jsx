import { Pencil, Wallet } from 'lucide-react';
import { rupiah } from '../../utils/storage';
import { btn2, card } from '../ui';
import CatBars from './CatBars';
import { useLanguage } from '../../i18n/index.jsx';

// Tab Ringkasan: angka utama, saldo per akun, kategori, modal ikan, piutang dan hutang
export default function OverviewTab({
  accounts,
  bal,
  income,
  expense,
  totalBal,
  byCat,
  fishBuy,
  stockValue,
  piutang,
  hutang,
  onSetBalance,
}) {
  const { t } = useLanguage();
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className={card}>
          <div className="text-xs text-slate-500">{t('Pemasukan')}</div>
          <b className="text-teal-600 text-lg">{rupiah(income)}</b>
        </div>
        <div className={card}>
          <div className="text-xs text-slate-500">{t('Pengeluaran')}</div>
          <b className="text-orange-600 text-lg">{rupiah(expense)}</b>
        </div>
        <div className={card}>
          <div className="text-xs text-slate-500">{t('Laba bersih')}</div>
          <b className={`text-lg ${income - expense < 0 ? 'text-red-600' : ''}`}>{rupiah(income - expense)}</b>
        </div>
        <div className={card}>
          <div className="text-xs text-slate-500">{t('Total saldo semua akun')}</div>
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
            <button className={btn2} onClick={() => onSetBalance(a)}>
              <Pencil size={14} />
              {t('Setel saldo')}
            </button>
          </div>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <div className={card}>
          <h3 className="font-semibold mb-3 text-sm">{t('Pengeluaran per kategori')}</h3>
          <CatBars rows={byCat('out')} color="bg-orange-400" />
        </div>
        <div className={card}>
          <h3 className="font-semibold mb-3 text-sm">{t('Pemasukan per kategori')}</h3>
          <CatBars rows={byCat('in')} color="bg-teal-500" />
        </div>
      </div>
      <div className={card}>
        <h3 className="font-semibold mb-3 text-sm">{t('Modal ikan')}</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-xs text-slate-500">{t('Pembelian ikan / indukan (periode ini)')}</div>
            <b className="text-lg">{rupiah(fishBuy)}</b>
          </div>
          <div>
            <div className="text-xs text-slate-500">{t('Nilai stok ikan hidup (berdasarkan HPP)')}</div>
            <b className="text-lg">{rupiah(stockValue)}</b>
          </div>
        </div>
        <p className="text-xs text-slate-500 mt-2">
          {t('Catat pembelian lewat Pengeluaran dengan kategori')} <b>{t('Pembelian Indukan')}</b>. {t('Isi')}{' '}
          <b>{t('HPP / pasang')}</b> {t('tiap strain di menu Katalog (Edit) agar nilai stok terhitung.')}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={card}>
          <div className="text-xs text-slate-500">{t('Piutang (belum dibayar customer)')}</div>
          <b className="text-lg">{rupiah(piutang)}</b>
        </div>
        <div className={card}>
          <div className="text-xs text-slate-500">{t('Hutang (belum Anda bayar)')}</div>
          <b className="text-lg">{rupiah(hutang)}</b>
        </div>
      </div>
    </>
  );
}

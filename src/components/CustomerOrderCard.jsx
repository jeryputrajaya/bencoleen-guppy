import { FileText, RotateCcw, CreditCard } from 'lucide-react';
import { rupiah } from '../utils/storage';
import { ORDER_STEPS, PAY_BADGE, normalizeOrder } from '../utils/orders';
import { useLanguage } from '../i18n/index.jsx';

export default function CustomerOrderCard({ order, onPay, onInvoice, onReorder }) {
  const { t } = useLanguage();
  const o = normalizeOrder(order);
  const idx = ORDER_STEPS.indexOf(o.status);
  const needPay = o.payMethod && o.payMethod.type !== 'cod' && ['Belum bayar', 'Gagal'].includes(o.payStatus);
  return (
    <div className="shop-panel rounded-2xl p-4">
      <div className="flex justify-between gap-3">
        <div>
          <div className="font-semibold">
            {o.no} <span className="text-sm text-slate-400 font-normal">· {o.date}</span>
          </div>
          <div className="text-sm text-slate-300">{o.items.map((i) => `${i.strain} ×${i.qty}`).join(', ')}</div>
          {o.total > 0 && <div className="font-bold gold-text mt-1">{rupiah(o.total)}</div>}
        </div>
        <span className={`h-fit text-xs px-2 py-1 rounded-full ${PAY_BADGE[o.payStatus] || ''}`}>{t(o.payStatus)}</span>
      </div>
      {o.status === 'Batal' ? (
        <div className="mt-3 text-sm text-rose-300">{t('Pesanan dibatalkan.')}</div>
      ) : (
        <div className="mt-4 flex items-center">
          {ORDER_STEPS.map((s, i) => (
            <div key={s} className="flex items-center flex-1 last:flex-none">
              <div className="flex flex-col items-center gap-1">
                <div className={`w-3.5 h-3.5 rounded-full ${i <= idx ? 'bg-amber-300' : 'bg-white/15'}`} />
                <span className={`text-[11px] ${i <= idx ? 'text-slate-100' : 'text-slate-500'}`}>{t(s)}</span>
              </div>
              {i < ORDER_STEPS.length - 1 && (
                <div className={`h-0.5 flex-1 mx-1 mb-4 ${i < idx ? 'bg-amber-300' : 'bg-white/10'}`} />
              )}
            </div>
          ))}
        </div>
      )}
      {o.resi && (
        <div className="text-sm mt-2 text-cyan-300">
          {t('Dikirim via')} {o.courier || t('kurir')} · {t('Resi')}: <b>{o.resi}</b>
        </div>
      )}
      <div className="flex flex-wrap gap-2 mt-3">
        {o.payMethod && o.payMethod.type !== 'cod' && o.status !== 'Batal' && o.payStatus !== 'Lunas' && (
          <button
            onClick={onPay}
            className={`${needPay ? 'gold-btn' : 'ghost-btn'} rounded-xl px-3 py-2 text-sm inline-flex items-center gap-1.5`}
          >
            <CreditCard size={14} />
            {needPay ? t('Bayar / unggah bukti') : t('Lihat pembayaran')}
          </button>
        )}
        <button onClick={onInvoice} className="ghost-btn rounded-xl px-3 py-2 text-sm inline-flex items-center gap-1.5">
          <FileText size={14} />
          {t('Invoice')}
        </button>
        <button onClick={onReorder} className="ghost-btn rounded-xl px-3 py-2 text-sm inline-flex items-center gap-1.5">
          <RotateCcw size={14} />
          {t('Pesan lagi')}
        </button>
      </div>
    </div>
  );
}

import { Printer } from 'lucide-react';
import { rupiah } from '../utils/storage';
import { normalizeOrder } from '../utils/orders';
import { useLanguage } from '../i18n/index.jsx';

export default function Invoice({ order, settings, onClose }) {
  const { t } = useLanguage();
  const o = normalizeOrder(order);
  return (
    <div className="fixed inset-0 z-[90] bg-black/70 overflow-y-auto p-4" onClick={onClose}>
      <div
        className="max-w-2xl mx-auto bg-white text-slate-800 rounded-2xl p-6 print-area"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start gap-4">
          <div>
            <div className="font-extrabold text-xl text-teal-700">{settings.shopName}</div>
            <div className="text-xs text-slate-500">
              {settings.address}
              {settings.wa ? ` · WA ${settings.wa}` : ''}
            </div>
          </div>
          <div className="text-right">
            <div className="font-bold">{t('INVOICE')}</div>
            <div className="text-sm">{o.no}</div>
            <div className="text-xs text-slate-500">{o.date}</div>
          </div>
        </div>
        <div className="mt-4 text-sm">
          <div className="text-slate-500 text-xs">{t('Ditagihkan kepada')}</div>
          <div className="font-semibold">{o.customerName}</div>
          <div>{o.phone}</div>
          <div className="text-slate-600">{o.address || '-'}</div>
        </div>
        <table className="w-full text-sm mt-4">
          <thead>
            <tr className="border-b text-left text-slate-500">
              <th className="py-2">{t('Item')}</th>
              <th>{t('Qty')}</th>
              <th className="text-right">{t('Harga')}</th>
              <th className="text-right">{t('Jumlah')}</th>
            </tr>
          </thead>
          <tbody>
            {o.items.map((i, k) => (
              <tr key={k} className="border-b">
                <td className="py-2">{i.strain}</td>
                <td>
                  {i.qty} {t('pasang')}
                </td>
                <td className="text-right">{rupiah(i.price)}</td>
                <td className="text-right">{rupiah(i.price * i.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 ml-auto max-w-xs text-sm space-y-1">
          <div className="flex justify-between">
            <span>{t('Subtotal')}</span>
            <span>{rupiah(o.subtotal)}</span>
          </div>
          {o.discount > 0 && (
            <div className="flex justify-between text-green-700">
              <span>
                {t('Diskon')}
                {o.coupon ? ` (${o.coupon})` : ''}
              </span>
              <span>-{rupiah(o.discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>
              {t('Ongkir')} ({t(o.shipping?.name)})
            </span>
            <span>{rupiah(o.shipping?.fee)}</span>
          </div>
          <div className="flex justify-between font-bold text-base border-t pt-1">
            <span>{t('Total')}</span>
            <span>{rupiah(o.total)}</span>
          </div>
        </div>
        <div className="mt-4 text-sm">
          {t('Pembayaran')}: <b>{t(o.payMethod?.label || '-')}</b> · {t('Status')}: <b>{t(o.payStatus)}</b>
        </div>
        <p className="text-xs text-slate-500 mt-4">{t(settings.footer)}</p>
        <div className="no-print flex gap-2 mt-5">
          <button
            onClick={() => window.print()}
            className="rounded-xl bg-cyan-600 text-white px-4 py-2 text-sm font-medium inline-flex items-center gap-1.5"
          >
            <Printer size={15} />
            {t('Cetak / Simpan PDF')}
          </button>
          <button onClick={onClose} className="rounded-xl border px-4 py-2 text-sm">
            {t('Tutup')}
          </button>
        </div>
      </div>
    </div>
  );
}

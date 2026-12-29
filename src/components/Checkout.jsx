import { useState } from 'react';
import { Tag } from 'lucide-react';
import { rupiah } from '../utils/storage';
import { Overlay, Head, field } from './ShopUI';
import { useLanguage } from '../i18n/index.jsx';

export const payOptions = (s) =>
  [
    s.banks?.length && { type: 'transfer', label: 'Transfer Bank' },
    s.qris && { type: 'qris', label: 'QRIS' },
    s.ewallets?.length && { type: 'ewallet', label: 'E-Wallet (DANA, OVO, GoPay, dll.)' },
    s.cod && { type: 'cod', label: 'Bayar di Tempat (COD)' },
  ].filter(Boolean);

export default function Checkout({ items, settings, profile, note: note0, onClose, onPlace }) {
  const { t } = useLanguage();
  const opts = payOptions(settings);
  const price = (s) => +s.price || 0;
  const [f, setF] = useState({
    phone: profile.phone || '',
    address: profile.address || '',
    ship: settings.shipping[0]?.id || '',
    pay: opts[0]?.type || '',
    note: note0 || '',
    code: '',
  });
  const [cp, setCp] = useState(null);
  const [err, setErr] = useState('');
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setErr('');
  };
  const ship = settings.shipping.find((x) => x.id === f.ship);
  const subtotal = items.reduce((sum, c) => sum + price(c.s) * c.qty, 0);
  const discount = cp
    ? cp.type === 'pct'
      ? Math.floor((subtotal * cp.value) / 100)
      : Math.min(+cp.value, subtotal)
    : 0;
  const fee = ship?.fee || 0;
  const total = subtotal - discount + fee;

  const apply = () => {
    const c = (settings.coupons || []).find((x) => x.active && x.code.toLowerCase() === f.code.trim().toLowerCase());
    if (c) {
      setCp(c);
      setErr('');
    } else {
      setCp(null);
      setErr(t('Kode kupon tidak valid atau sudah tidak aktif'));
    }
  };
  const submit = () => {
    if (!f.phone.trim()) return setErr(t('Nomor HP wajib diisi'));
    if (!ship?.pickup && !f.address.trim()) return setErr(t('Alamat pengiriman wajib diisi'));
    if (!f.pay) return setErr(t('Belum ada metode pembayaran aktif. Silakan hubungi penjual.'));
    onPlace({
      ...f,
      ship,
      coupon: cp?.code || '',
      subtotal,
      discount,
      fee,
      total,
      payLabel: opts.find((o) => o.type === f.pay)?.label,
    });
  };
  return (
    <Overlay onClose={onClose}>
      <Head title={t('Checkout')} onClose={onClose} />
      <div className="p-5 space-y-4">
        <div className="shop-glass rounded-xl p-3 text-sm space-y-1">
          {items.map((c) => (
            <div key={c.id} className="flex justify-between">
              <span>
                {c.s.name} ×{c.qty}
              </span>
              <span>{rupiah(price(c.s) * c.qty)}</span>
            </div>
          ))}
        </div>
        <div>
          <label className="text-sm text-slate-300">{t('Nomor HP / WhatsApp')}</label>
          <input
            type="tel"
            className={field + ' mt-1'}
            value={f.phone}
            onChange={set('phone')}
            placeholder="08xxxxxxxxxx"
          />
        </div>
        <div>
          <label className="text-sm text-slate-300">{t('Pengiriman')}</label>
          <select className={field + ' mt-1'} value={f.ship} onChange={set('ship')}>
            {settings.shipping.map((s) => (
              <option key={s.id} value={s.id} className="text-black">
                {t(s.name)} {s.fee ? `(${rupiah(s.fee)})` : ''}
              </option>
            ))}
          </select>
        </div>
        {!ship?.pickup && (
          <div>
            <label className="text-sm text-slate-300">{t('Alamat pengiriman')}</label>
            <textarea
              rows={3}
              className={field + ' mt-1'}
              value={f.address}
              onChange={set('address')}
              placeholder={t('Jalan, kota, kode pos')}
            />
          </div>
        )}
        <div>
          <label className="text-sm text-slate-300">{t('Metode pembayaran')}</label>
          <div className="mt-1 grid gap-2">
            {opts.map((o) => (
              <label
                key={o.type}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 cursor-pointer ${f.pay === o.type ? 'border-amber-300 bg-amber-300/10' : 'border-white/10'}`}
              >
                <input
                  type="radio"
                  name="pay"
                  checked={f.pay === o.type}
                  onChange={() => setF({ ...f, pay: o.type })}
                />
                {t(o.label)}
              </label>
            ))}
            {!opts.length && (
              <p className="text-sm text-amber-300">{t('Penjual belum mengaktifkan metode pembayaran.')}</p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <input className={field} placeholder={t('Kode kupon')} value={f.code} onChange={set('code')} />
          <button
            onClick={apply}
            className="ghost-btn rounded-xl px-4 text-sm font-semibold inline-flex items-center gap-1"
          >
            <Tag size={14} />
            {t('Pakai')}
          </button>
        </div>
        <textarea
          rows={2}
          className={field}
          placeholder={t('Catatan untuk penjual (opsional)')}
          value={f.note}
          onChange={set('note')}
        />
        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-300">{t('Subtotal')}</span>
            <span>{rupiah(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-300">
              <span>
                {t('Diskon')} ({cp.code})
              </span>
              <span>-{rupiah(discount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-300">{t('Ongkir')}</span>
            <span>{ship?.fee ? rupiah(fee) : ship?.pickup ? t('Gratis') : t('Dikonfirmasi penjual')}</span>
          </div>
          <div className="flex justify-between text-lg font-bold border-t border-white/10 pt-2">
            <span>{t('Total')}</span>
            <span className="gold-text">{rupiah(total)}</span>
          </div>
        </div>
        {err && <p className="text-sm text-rose-300">{err}</p>}
        <button onClick={submit} className="gold-btn rounded-xl py-3 w-full text-sm">
          {t('Buat pesanan')}
        </button>
      </div>
    </Overlay>
  );
}

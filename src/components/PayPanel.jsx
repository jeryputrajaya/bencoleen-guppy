import { useEffect, useState } from 'react';
import { Copy, Upload, MessageCircle, Check } from 'lucide-react';
import { rupiah, compressImage } from '../utils/storage';
import { Overlay, Head } from './ShopUI';
import { useLanguage } from '../i18n/index.jsx';
import { isSupabaseConfigured, getPaymentInstructions } from '../lib/db';

export default function PayPanel({ order, settings, wa, onProof, onClose }) {
  const { t } = useLanguage();
  const [msg, setMsg] = useState('');
  // Bank/QRIS/e-wallet details are private in Supabase mode: they are
  // released per order (invoice + phone) instead of living in public
  // settings. Local mode keeps reading them from settings as before.
  const [payInfo, setPayInfo] = useState(null);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    getPaymentInstructions(order.no, order.phone).then(({ data }) => data && setPayInfo(data));
  }, [order.no, order.phone]);
  const banks = payInfo?.banks?.length ? payInfo.banks : settings.banks;
  const qris = payInfo?.qris_url || settings.qris;
  const ewallets = payInfo?.ewallets?.length ? payInfo.ewallets : settings.ewallets;
  const payType = order.payMethod?.type;
  const copy = async (v) => {
    try {
      await navigator.clipboard.writeText(v);
      setMsg(t('Disalin'));
      setTimeout(() => setMsg(''), 1200);
    } catch {
      /* abaikan */
    }
  };
  const up = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      onProof(await compressImage(file, 1000));
    } catch {
      alert(t('Gagal membaca gambar'));
    }
  };
  const link =
    `https://wa.me/${wa}?text=` +
    encodeURIComponent(
      `Halo ${settings.shopName}, saya ${order.customerName} sudah membuat pesanan ${order.no} dengan total ${rupiah(order.total)}. Mohon dicek ya.`,
    );
  const row = (label, value) => (
    <div className="flex items-center justify-between shop-glass rounded-xl px-3 py-2.5 text-sm">
      <div>
        <div className="font-semibold">{label}</div>
        <div className="text-slate-300">{value}</div>
      </div>
      <button
        onClick={() => copy(String(value).replace(/\s/g, ''))}
        className="p-2 rounded-lg bg-white/10"
        aria-label={t('Salin')}
      >
        <Copy size={15} />
      </button>
    </div>
  );
  return (
    <Overlay onClose={onClose}>
      <Head title={t('Pembayaran')} onClose={onClose} />
      <div className="p-5 space-y-4">
        <div className="text-center">
          <div className="text-sm text-slate-300">
            {t('Pesanan')} {order.no}
          </div>
          <div className="font-display text-3xl font-bold gold-text mt-1">{rupiah(order.total)}</div>
          <div className="text-sm text-slate-300 mt-1">
            {t(order.payMethod?.label)} · {t(order.payStatus)}
          </div>
        </div>
        {payType === 'transfer' && (
          <div className="space-y-2">
            {banks.map((b) => (
              <div key={b.id}>{row(`${b.name} ${t('a.n.')} ${b.holder}`, b.number)}</div>
            ))}
            <p className="text-xs text-slate-400">
              {t('Transfer sesuai total agar mudah dicek, lalu unggah bukti di bawah.')}
            </p>
          </div>
        )}
        {payType === 'qris' &&
          (qris ? (
            <div className="text-center">
              <img src={qris} alt="QRIS" className="mx-auto max-h-72 rounded-xl bg-white p-2" />
              <p className="text-xs text-slate-400 mt-2">
                {t('Scan dengan aplikasi bank atau e-wallet, lalu unggah bukti.')}
              </p>
            </div>
          ) : (
            <p className="text-sm text-amber-300">{t('QRIS belum diatur penjual.')}</p>
          ))}
        {payType === 'ewallet' && (
          <div className="space-y-2">
            {ewallets.map((w) => (
              <div key={w.id}>{row(`${w.name} ${t('a.n.')} ${w.holder}`, w.number)}</div>
            ))}
          </div>
        )}
        {payType === 'cod' && (
          <p className="text-sm text-slate-300">
            {t('Bayar tunai saat pesanan diterima. Penjual akan mengonfirmasi lewat WhatsApp.')}
          </p>
        )}
        {payType !== 'cod' && (
          <div>
            {order.proof && <img src={order.proof} alt={t('Bukti')} className="rounded-xl max-h-56 mx-auto mb-3" />}
            <label className="ghost-btn rounded-xl py-3 w-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
              <Upload size={16} />
              {order.proof ? t('Ganti bukti pembayaran') : t('Unggah bukti pembayaran')}
              <input type="file" accept="image/*" hidden onChange={up} />
            </label>
            {order.payStatus === 'Menunggu verifikasi' && (
              <p className="text-sm text-emerald-300 mt-2 flex items-center gap-1">
                <Check size={14} />
                {t('Bukti terkirim, menunggu dicek penjual.')}
              </p>
            )}
            {order.payStatus === 'Gagal' && (
              <p className="text-sm text-rose-300 mt-2">
                {t('Bukti ditolak penjual. Silakan unggah ulang atau hubungi penjual.')}
              </p>
            )}
          </div>
        )}
        {msg && <p className="text-xs text-emerald-300">{msg}</p>}
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl py-3 w-full text-sm font-bold bg-emerald-500 text-white inline-flex items-center justify-center gap-2"
        >
          <MessageCircle size={16} />
          {t('Konfirmasi lewat WhatsApp')}
        </a>
      </div>
    </Overlay>
  );
}

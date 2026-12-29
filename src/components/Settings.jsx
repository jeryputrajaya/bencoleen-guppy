import { Plus, Trash2, ImagePlus } from 'lucide-react';
import { uid, compressImage, storageInfo } from '../utils/storage';
import { Field, inp, btn2, card } from './ui';
import { useLanguage } from '../i18n/index.jsx';

const Row = ({ children }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 items-end border-b pb-2 mb-2">{children}</div>
);

export default function Settings({ settings, setSettings }) {
  const { t } = useLanguage();
  const set = (k, v) => setSettings({ ...settings, [k]: v });
  const info = storageInfo();
  const upd = (k, id, p) =>
    set(
      k,
      settings[k].map((x) => (x.id === id ? { ...x, ...p } : x)),
    );
  const add = (k, item) => set(k, [...(settings[k] || []), { id: uid(), ...item }]);
  const del = (k, id) =>
    set(
      k,
      settings[k].filter((x) => x.id !== id),
    );
  const qr = async (f) => {
    if (!f) return;
    try {
      set('qris', await compressImage(f, 700));
    } catch {
      alert(t('Gagal membaca gambar'));
    }
  };
  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-xl font-bold">{t('Pengaturan Toko')}</h1>
      <div className={card}>
        <h3 className="font-semibold mb-2">{t('Profil toko')}</h3>
        <div className="grid md:grid-cols-2 gap-2">
          <Field label={t('Nama toko')}>
            <input className={inp} value={settings.shopName} onChange={(e) => set('shopName', e.target.value)} />
          </Field>
          <Field label={t('Nomor WhatsApp toko (08xx / 62xx)')}>
            <input className={inp} value={settings.wa} onChange={(e) => set('wa', e.target.value)} />
          </Field>
        </div>
        <Field label={t('Alamat toko')}>
          <input className={inp} value={settings.address} onChange={(e) => set('address', e.target.value)} />
        </Field>
        <Field label={t('Catatan kaki invoice')}>
          <input className={inp} value={settings.footer} onChange={(e) => set('footer', e.target.value)} />
        </Field>
      </div>

      <div className={card}>
        <h3 className="font-semibold mb-2">{t('Rekening bank')}</h3>
        {settings.banks.map((b) => (
          <Row key={b.id}>
            <Field label={t('Bank')}>
              <input className={inp} value={b.name} onChange={(e) => upd('banks', b.id, { name: e.target.value })} />
            </Field>
            <Field label={t('No. rekening')}>
              <input
                className={inp}
                value={b.number}
                onChange={(e) => upd('banks', b.id, { number: e.target.value })}
              />
            </Field>
            <Field label={t('Atas nama')}>
              <input
                className={inp}
                value={b.holder}
                onChange={(e) => upd('banks', b.id, { holder: e.target.value })}
              />
            </Field>
            <button className={btn2 + ' text-red-600 mb-3'} onClick={() => del('banks', b.id)}>
              <Trash2 size={14} />
            </button>
          </Row>
        ))}
        <button className={btn2} onClick={() => add('banks', { name: '', number: '', holder: '' })}>
          <Plus size={14} />
          {t('Tambah rekening')}
        </button>
      </div>

      <div className={card}>
        <h3 className="font-semibold mb-2">{t('E-Wallet (DANA, OVO, GoPay, ShopeePay)')}</h3>
        {settings.ewallets.map((b) => (
          <Row key={b.id}>
            <Field label={t('E-wallet')}>
              <input className={inp} value={b.name} onChange={(e) => upd('ewallets', b.id, { name: e.target.value })} />
            </Field>
            <Field label={t('Nomor')}>
              <input
                className={inp}
                value={b.number}
                onChange={(e) => upd('ewallets', b.id, { number: e.target.value })}
              />
            </Field>
            <Field label={t('Atas nama')}>
              <input
                className={inp}
                value={b.holder}
                onChange={(e) => upd('ewallets', b.id, { holder: e.target.value })}
              />
            </Field>
            <button className={btn2 + ' text-red-600 mb-3'} onClick={() => del('ewallets', b.id)}>
              <Trash2 size={14} />
            </button>
          </Row>
        ))}
        <button className={btn2} onClick={() => add('ewallets', { name: '', number: '', holder: '' })}>
          <Plus size={14} />
          {t('Tambah e-wallet')}
        </button>
      </div>

      <div className={card}>
        <h3 className="font-semibold mb-2">{t('QRIS & COD')}</h3>
        <div className="flex flex-wrap items-center gap-4">
          {settings.qris && <img src={settings.qris} alt="QRIS" className="h-32 rounded-lg border" />}
          <label className={btn2 + ' cursor-pointer'}>
            <ImagePlus size={14} />
            {settings.qris ? t('Ganti gambar QRIS') : t('Unggah gambar QRIS')}
            <input type="file" accept="image/*" hidden onChange={(e) => qr(e.target.files[0])} />
          </label>
          {settings.qris && (
            <button className={btn2 + ' text-red-600'} onClick={() => set('qris', '')}>
              {t('Hapus QRIS')}
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 mt-3 text-sm">
          <input type="checkbox" checked={settings.cod} onChange={(e) => set('cod', e.target.checked)} />
          {t('Aktifkan bayar di tempat (COD)')}
        </label>
      </div>

      <div className={card}>
        <h3 className="font-semibold mb-2">{t('Pengiriman')}</h3>
        {settings.shipping.map((s) => (
          <Row key={s.id}>
            <Field label={t('Nama layanan')}>
              <input className={inp} value={s.name} onChange={(e) => upd('shipping', s.id, { name: e.target.value })} />
            </Field>
            <Field label={t('Ongkir (Rp)')}>
              <input
                type="number"
                className={inp}
                value={s.fee}
                onChange={(e) => upd('shipping', s.id, { fee: +e.target.value || 0 })}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm mb-3">
              <input
                type="checkbox"
                checked={!!s.pickup}
                onChange={(e) => upd('shipping', s.id, { pickup: e.target.checked })}
              />
              {t('Ambil di tempat')}
            </label>
            <button className={btn2 + ' text-red-600 mb-3'} onClick={() => del('shipping', s.id)}>
              <Trash2 size={14} />
            </button>
          </Row>
        ))}
        <button className={btn2} onClick={() => add('shipping', { name: '', fee: 0, pickup: false })}>
          <Plus size={14} />
          {t('Tambah layanan')}
        </button>
      </div>

      <div className={card}>
        <h3 className="font-semibold mb-2">{t('Kupon diskon')}</h3>
        {(settings.coupons || []).map((c) => (
          <Row key={c.id}>
            <Field label={t('Kode')}>
              <input className={inp} value={c.code} onChange={(e) => upd('coupons', c.id, { code: e.target.value })} />
            </Field>
            <Field label={t('Jenis')}>
              <select className={inp} value={c.type} onChange={(e) => upd('coupons', c.id, { type: e.target.value })}>
                <option value="pct">{t('Persen (%)')}</option>
                <option value="nom">{t('Nominal (Rp)')}</option>
              </select>
            </Field>
            <Field label={t('Nilai')}>
              <input
                type="number"
                className={inp}
                value={c.value}
                onChange={(e) => upd('coupons', c.id, { value: +e.target.value || 0 })}
              />
            </Field>
            <div className="flex gap-2 mb-3">
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  checked={c.active}
                  onChange={(e) => upd('coupons', c.id, { active: e.target.checked })}
                />
                {t('Aktif')}
              </label>
              <button className={btn2 + ' text-red-600'} onClick={() => del('coupons', c.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          </Row>
        ))}
        <button className={btn2} onClick={() => add('coupons', { code: '', type: 'pct', value: 10, active: true })}>
          <Plus size={14} />
          {t('Tambah kupon')}
        </button>
      </div>

      <div className={card}>
        <h3 className="font-semibold mb-2">{t('Penyimpanan data')}</h3>
        <div className="h-2 rounded-full bg-slate-200">
          <div
            className={`h-2 rounded-full ${info.pct > 80 ? 'bg-red-500' : 'bg-teal-500'}`}
            style={{ width: info.pct + '%' }}
          />
        </div>
        <p className="text-sm text-slate-600 mt-2">
          {t('Terpakai sekitar')} {info.mb} MB ({info.pct}% {t('dari perkiraan batas browser')}).{' '}
          {t(
            'Jika mendekati penuh: lakukan Backup JSON, kecilkan atau hapus foto lama, dan hapus bukti bayar yang sudah tidak diperlukan.',
          )}
        </p>
      </div>

      <div className={card + ' bg-amber-50'}>
        <h3 className="font-semibold mb-1">{t('Pembayaran otomatis (Midtrans / Xendit)')}</h3>
        <p className="text-sm text-slate-600">
          {t(
            'Belum aktif. Pembayaran otomatis (QRIS, virtual account, kartu) membutuhkan server dan akun payment gateway, jadi dikerjakan di tahap berikutnya. Sampai saat itu, pembayaran manual di atas sudah bisa dipakai.',
          )}
        </p>
      </div>
    </div>
  );
}

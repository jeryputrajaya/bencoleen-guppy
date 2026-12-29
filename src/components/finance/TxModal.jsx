import { IN_CATS, OUT_CATS } from '../../utils/finance';
import { Modal, Field, inp, btn } from '../ui';
import { useLanguage } from '../../i18n/index.jsx';

// Jendela isian transaksi (pemasukan, pengeluaran, transfer). State formulir dipegang FinanceManager.
export default function TxModal({ form, setForm, accounts, onSave }) {
  const { t } = useLanguage();
  const setType = (type) =>
    setForm({ ...form, type, category: type === 'in' ? IN_CATS[0] : type === 'out' ? OUT_CATS[0] : '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Modal
      title={
        form.id
          ? t('Edit Transaksi')
          : form.type === 'in'
            ? t('Catat Pemasukan')
            : form.type === 'out'
              ? t('Catat Pengeluaran')
              : t('Transfer Antar Akun')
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
            {t(l)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('Tanggal')}>
          <input type="date" className={inp} value={form.date} onChange={set('date')} />
        </Field>
        <Field label={form.type === 'transfer' ? t('Dari akun') : t('Akun')}>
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
        <Field label={t('Ke akun')}>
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
          <Field label={t('Kategori')}>
            <select className={inp} value={form.category} onChange={set('category')}>
              {(form.type === 'in' ? IN_CATS : OUT_CATS).map((c) => (
                <option key={c} value={c}>
                  {t(c)}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={form.type === 'in' ? t('Pembeli') : t('Toko / pihak')}>
              <input className={inp} value={form.party} onChange={set('party')} />
            </Field>
            <Field label={t('Jumlah')}>
              <input type="number" className={inp} value={form.qty} onChange={set('qty')} />
            </Field>
          </div>
          <Field label={t('Keterangan')}>
            <input
              className={inp}
              value={form.item}
              onChange={set('item')}
              placeholder={form.type === 'in' ? t('mis. Penjualan AFR 3 pasang') : t('mis. Pakan Hikari 500 gr')}
            />
          </Field>
        </>
      )}
      <Field label={t('Nominal total (Rp)')}>
        <input type="number" className={inp} value={form.total} onChange={set('total')} />
      </Field>
      <button className={btn + ' w-full justify-center'} onClick={onSave}>
        {t('Simpan')}
      </button>
    </Modal>
  );
}

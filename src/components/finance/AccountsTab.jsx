import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { uid, rupiah } from '../../utils/storage';
import { Modal, Field, inp, btn, btn2, card } from '../ui';
import { useLanguage } from '../../i18n/index.jsx';

// Tab Akun: daftar akun, tambah, edit, hapus. Jendela isian akun dimiliki tab ini.
export default function AccountsTab({ accounts, setAccounts, all, bal, onSetBalance }) {
  const { t } = useLanguage();
  const [accForm, setAccForm] = useState(null);

  const saveAcc = () => {
    if (!accForm.name.trim()) return alert(t('Nama akun wajib diisi'));
    setAccounts(
      accForm.id
        ? accounts.map((a) => (a.id === accForm.id ? { ...accForm, opening: +accForm.opening || 0 } : a))
        : [...accounts, { id: uid(), name: accForm.name, opening: +accForm.opening || 0 }],
    );
    setAccForm(null);
  };
  const delAcc = (a) => {
    if (all.some((t) => t.accountId === a.id || t.toAccountId === a.id))
      return alert(t('Akun ini sudah dipakai transaksi, tidak bisa dihapus.'));
    if (confirm(`${t('Hapus akun')} ${a.name}?`)) setAccounts(accounts.filter((x) => x.id !== a.id));
  };

  return (
    <>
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
              <div className="text-xs text-slate-500">
                {t('Saldo awal')} {rupiah(a.opening)}
              </div>
              <button className={btn2 + ' mt-3'} onClick={() => onSetBalance(a)}>
                <Pencil size={14} />
                {t('Setel saldo sebenarnya')}
              </button>
            </div>
          ))}
        </div>
        <button className={btn} onClick={() => setAccForm({ name: '', opening: 0 })}>
          <Plus size={16} />
          {t('Tambah akun')}
        </button>
        <p className="text-xs text-slate-500">
          {t(
            'Isi saldo awal sesuai uang yang ada saat Anda mulai memakai aplikasi, agar saldo di sini cocok dengan kas dan rekening asli.',
          )}
        </p>
      </>
      {accForm && (
        <Modal title={accForm.id ? t('Edit Akun') : t('Tambah Akun')} onClose={() => setAccForm(null)}>
          <Field label={t('Nama akun')}>
            <input
              className={inp}
              value={accForm.name}
              onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
              placeholder={t('mis. BCA, DANA, Kas Kecil')}
            />
          </Field>
          <Field label={t('Saldo awal (Rp)')}>
            <input
              type="number"
              className={inp}
              value={accForm.opening}
              onChange={(e) => setAccForm({ ...accForm, opening: e.target.value })}
            />
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={saveAcc}>
            {t('Simpan')}
          </button>
        </Modal>
      )}
    </>
  );
}

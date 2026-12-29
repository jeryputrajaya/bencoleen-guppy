import { rupiah } from '../../utils/storage';
import { Modal, Field, inp, btn } from '../ui';
import { useLanguage } from '../../i18n/index.jsx';

// Jendela "Setel saldo sebenarnya". Dipakai tab Ringkasan dan tab Akun.
export default function SetBalanceModal({ setBal, setSetBal, bal, onSave }) {
  const { t } = useLanguage();
  return (
    <Modal title={`${t('Setel saldo')}: ${setBal.acc.name}`} onClose={() => setSetBal(null)}>
      <p className="text-sm text-slate-600 mb-3">
        {t('Saldo di aplikasi sekarang')}: <b>{rupiah(bal[setBal.acc.id])}</b>
      </p>
      <Field label={t('Saldo sebenarnya (Rp)')}>
        <input
          type="number"
          className={inp}
          value={setBal.actual}
          onChange={(e) => setSetBal({ ...setBal, actual: e.target.value })}
        />
      </Field>
      {setBal.actual !== '' && (
        <p className="text-xs text-slate-500 mb-3">
          {t('Selisih yang dikoreksi')}: <b>{rupiah((+setBal.actual || 0) - (bal[setBal.acc.id] || 0))}</b>.{' '}
          {t('Koreksi dilakukan lewat saldo awal, sehingga laba dan laporan tidak berubah.')}
        </p>
      )}
      <button className={btn + ' w-full justify-center'} onClick={onSave}>
        {t('Simpan saldo')}
      </button>
    </Modal>
  );
}

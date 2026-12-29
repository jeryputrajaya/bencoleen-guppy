import { X } from 'lucide-react';
import { useLanguage } from '../i18n/index.jsx';
export const inp =
  'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white';
export const btn =
  'rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2 text-sm font-medium inline-flex items-center gap-1.5';
export const btn2 =
  'rounded-xl border border-slate-200 hover:bg-slate-100 px-3 py-2 text-sm inline-flex items-center gap-1.5';
export const card = 'bg-white rounded-2xl shadow-sm p-4';
export const Modal = ({ title, onClose, children }) => {
  const { t } = useLanguage();
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center p-4 border-b sticky top-0 bg-white z-10">
          <h3 className="font-bold">{t(title)}</h3>
          <button onClick={onClose} aria-label={t('Tutup')}>
            <X size={20} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
};
export const Field = ({ label, children }) => {
  const { t } = useLanguage();
  return (
    <label className="block mb-3">
      <span className="text-xs font-medium text-slate-600">{t(label)}</span>
      {children}
    </label>
  );
};
export const SearchBar = ({ value, onChange, placeholder }) => {
  const { t } = useLanguage();
  return (
    <input
      className={inp + ' !mt-0'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={t(placeholder || 'Cari...')}
    />
  );
};

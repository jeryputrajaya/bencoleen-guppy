import { X } from 'lucide-react';
import { useLanguage } from '../i18n/index.jsx';
export const field =
  'w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-300/60';
export const Overlay = ({ onClose, children }) => (
  <div
    className="fixed inset-0 z-[55] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
    onClick={onClose}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className="shop-panel text-slate-100 pop-in w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl"
    >
      {children}
    </div>
  </div>
);
export const Head = ({ title, onClose }) => {
  const { t } = useLanguage();
  return (
    <div className="flex items-center justify-between p-4 border-b border-white/10 sticky top-0 shop-panel z-10">
      <h3 className="font-display text-xl font-bold">{title}</h3>
      <button onClick={onClose} aria-label={t('Tutup')}>
        <X size={20} />
      </button>
    </div>
  );
};

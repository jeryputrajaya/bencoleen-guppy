import { useRef } from 'react';
import { useLanguage, LanguageToggle } from '../i18n/index.jsx';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Fish,
  Baby,
  ClipboardCheck,
  Wallet,
  ShoppingBag,
  Users,
  Settings,
  Download,
  Upload,
  LogOut,
  KeyRound,
} from 'lucide-react';
const LOGO = import.meta.env.BASE_URL + 'logo.png';
export const NAV = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['katalog', 'Katalog', Fish],
  ['batch', 'Batch', Baby],
  ['pesanan', 'Pesanan', ShoppingBag],
  ['pelanggan', 'Pelanggan', Users],
  ['perawatan', 'Perawatan', ClipboardCheck],
  ['keuangan', 'Keuangan', Wallet],
  ['pengaturan', 'Pengaturan', Settings],
];
export default function Sidebar({ onBackup, onRestore, onLogout, onChangePw, newOrders, demo, onResetDemo }) {
  const { t } = useLanguage();
  const f = useRef();
  const badge = (k) =>
    k === 'pesanan' &&
    newOrders > 0 && <span className="ml-auto bg-red-500 text-white text-[10px] rounded-full px-1.5">{newOrders}</span>;
  const side = 'flex items-center gap-2 text-sm text-slate-600 p-2 hover:bg-slate-100 rounded-lg';
  return (
    <>
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col bg-white border-r p-4">
        <div className="flex items-center gap-2 mb-6">
          <img src={LOGO} alt={t('Logo')} className="w-12 h-12 rounded-full shadow" />
          <div className="font-extrabold text-teal-700 leading-tight">
            BENCOLEEN
            <br />
            GUPPY
          </div>
        </div>
        <nav className="space-y-1 flex-1">
          {NAV.map(([k, l, I]) => (
            <NavLink
              key={k}
              to={'/admin/' + k}
              className={({ isActive }) =>
                `w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${isActive ? 'bg-cyan-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`
              }
            >
              <I size={18} />
              {t(l)}
              {badge(k)}
            </NavLink>
          ))}
        </nav>
        <div className="px-2 py-2">
          <LanguageToggle />
        </div>
        {demo && (
          <button onClick={onResetDemo} className={side + ' text-amber-600'}>
            {t('Reset data demo')}
          </button>
        )}
        <button onClick={onBackup} className={side}>
          <Download size={16} />
          {t('Backup JSON')}
        </button>
        <button onClick={() => f.current.click()} className={side}>
          <Upload size={16} />
          {t('Restore JSON')}
        </button>
        <button onClick={onChangePw} className={side}>
          <KeyRound size={16} />
          {t('Ganti Password')}
        </button>
        <button onClick={onLogout} className={side + ' text-red-600'}>
          <LogOut size={16} />
          {t('Keluar')}
        </button>
      </aside>
      <header className="md:hidden sticky top-0 z-30 bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 font-extrabold text-teal-700">
          <img src={LOGO} alt={t('Logo')} className="w-8 h-8 rounded-full" />
          BENCOLEEN GUPPY
        </div>
        <LanguageToggle />
        <div className="flex items-center gap-2 text-slate-500">
          <button onClick={onBackup} aria-label={t('Backup JSON')}>
            <Download size={18} />
          </button>
          <button onClick={() => f.current.click()} aria-label={t('Restore JSON')}>
            <Upload size={18} />
          </button>
          <button onClick={onChangePw} aria-label={t('Ganti Password')}>
            <KeyRound size={18} />
          </button>
          <button onClick={onLogout} className="text-red-500" aria-label={t('Keluar')}>
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <input
        ref={f}
        type="file"
        accept=".json"
        hidden
        onChange={(e) => e.target.files[0] && onRestore(e.target.files[0])}
      />
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t flex overflow-x-auto">
        {NAV.map(([k, l, I]) => (
          <NavLink
            key={k}
            to={'/admin/' + k}
            className={({ isActive }) =>
              `relative flex flex-col items-center py-2 text-[10px] min-w-[68px] shrink-0 flex-1 ${isActive ? 'text-cyan-600 font-semibold' : 'text-slate-500'}`
            }
          >
            <I size={20} />
            {t(l)}
            {k === 'pesanan' && newOrders > 0 && (
              <span className="absolute top-1 right-3 bg-red-500 text-white text-[9px] rounded-full px-1">
                {newOrders}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </>
  );
}

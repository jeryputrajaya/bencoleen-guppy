import { useState } from 'react';
import { Store, User } from 'lucide-react';
import { hash } from '../utils/auth';
import { uid } from '../utils/storage';
import { DEMO_ADMIN_PASS, DEMO_CUSTOMER } from '../config';
import { Field, inp, btn } from './ui';
import { LanguageToggle, useLanguage } from '../i18n/index.jsx';
import { isSupabaseConfigured, signInAdmin } from '../lib/auth';

const LOGO = import.meta.env.BASE_URL + 'logo.png';

// Dideklarasikan di luar Login agar tidak dibuat ulang setiap render
const Head = () => (
  <div className="text-center mb-5">
    <img src={LOGO} alt="BENCOLEEN GUPPY" className="w-28 h-28 mx-auto rounded-full shadow-lg mb-2" />
    <h1 className="font-extrabold text-teal-700 text-xl">BENCOLEEN GUPPY</h1>
  </div>
);

export default function Login({ seller, users, setUsers, onLogin, needSetup, onSetup, demo, onResetDemo }) {
  const { t } = useLanguage();
  const [role, setRole] = useState('customer');
  const [mode, setMode] = useState('masuk');
  const [f, setF] = useState({ name: '', username: '', password: '', password2: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setErr('');
  };

  const attempt = async (r, username, password, m) => {
    const h = await hash(password);
    if (r === 'seller' && isSupabaseConfigured) {
      // Supabase Auth: username field holds the admin email; role is
      // verified against profiles before the session is accepted.
      const { data, error } = await signInAdmin(username, password);
      if (error) return setErr(t(error.message === 'not-admin' ? 'Akun ini bukan admin' : 'Email atau password salah'));
      return onLogin(data);
    }
    if (r === 'seller') {
      if (!seller) return setErr(t('Memuat data, coba lagi sebentar...'));
      if (username.trim().toLowerCase() !== 'admin' || h !== seller.pw)
        return setErr(t('Username atau password salah'));
      return onLogin({ role: 'seller', id: 'admin', name: 'Penjual' });
    }
    const uname = username.trim().toLowerCase();
    if (!uname || password.length < 4) return setErr(t('Username wajib diisi, password minimal 4 karakter'));
    if (m === 'daftar') {
      if (!f.name.trim()) return setErr(t('Nama wajib diisi'));
      if (users.some((u) => u.username === uname) || uname === 'admin') return setErr(t('Username sudah dipakai'));
      const u = { id: uid(), name: f.name.trim(), username: uname, pw: h };
      setUsers([...users, u]);
      return onLogin({ role: 'customer', id: u.id, name: u.name });
    }
    const u = users.find((x) => x.username === uname && x.pw === h);
    if (!u) return setErr(t('Username atau password salah'));
    onLogin({ role: 'customer', id: u.id, name: u.name });
  };
  const submit = (e) => {
    e.preventDefault();
    attempt(role, f.username, f.password, mode);
  };
  const quick = (r) =>
    attempt(
      r,
      r === 'seller' ? 'admin' : DEMO_CUSTOMER.username,
      r === 'seller' ? DEMO_ADMIN_PASS : DEMO_CUSTOMER.pass,
      'masuk',
    );
  const setup = (e) => {
    e.preventDefault();
    if (f.password.length < 6) return setErr(t('Password minimal 6 karakter'));
    if (f.password !== f.password2) return setErr(t('Konfirmasi password tidak sama'));
    onSetup(f.password);
  };

  if (needSetup) {
    return (
      <div className="min-h-screen grid place-items-center p-4 bg-gradient-to-br from-cyan-50 to-teal-100">
        <form onSubmit={setup} className="relative bg-white rounded-2xl shadow-lg w-full max-w-sm p-6">
          <LanguageToggle className="absolute right-4 top-4" />
          <Head />
          <p className="text-sm text-slate-600 mb-4 text-center">
            {t('Pengaturan awal: buat password untuk akun penjual (username:')} <b>admin</b>).
          </p>
          <Field label={t('Password baru (min. 6 karakter)')}>
            <input type="password" className={inp} value={f.password} onChange={set('password')} />
          </Field>
          <Field label={t('Ulangi password')}>
            <input type="password" className={inp} value={f.password2} onChange={set('password2')} />
          </Field>
          {err && <p className="text-sm text-red-600 mb-3">{err}</p>}
          <button className={btn + ' w-full justify-center'}>{t('Simpan dan masuk')}</button>
        </form>
      </div>
    );
  }

  const tab = (r, label, I) => (
    <button
      type="button"
      onClick={() => {
        setRole(r);
        setMode('masuk');
        setErr('');
      }}
      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium ${role === r ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-600'}`}
    >
      <I size={16} />
      {label}
    </button>
  );
  return (
    <div className="min-h-screen grid place-items-center p-4 bg-gradient-to-br from-cyan-50 to-teal-100">
      <form onSubmit={submit} className="relative bg-white rounded-2xl shadow-lg w-full max-w-sm p-6">
        <LanguageToggle className="absolute right-4 top-4" />
        <Head />
        <div className="flex gap-2 mb-4">
          {tab('customer', t('Customer'), User)}
          {tab('seller', t('Penjual'), Store)}
        </div>
        {role === 'customer' && mode === 'daftar' && (
          <Field label={t('Nama Lengkap')}>
            <input className={inp} value={f.name} onChange={set('name')} />
          </Field>
        )}
        <Field label={role === 'seller' && isSupabaseConfigured ? t('Email') : t('Username')}>
          <input
            className={inp}
            value={f.username}
            onChange={set('username')}
            autoCapitalize="none"
            placeholder={role === 'seller' ? (isSupabaseConfigured ? 'email@contoh.com' : 'admin') : ''}
          />
        </Field>
        <Field label={t('Password')}>
          <input type="password" className={inp} value={f.password} onChange={set('password')} />
        </Field>
        {err && <p className="text-sm text-red-600 mb-3">{err}</p>}
        <button className={btn + ' w-full justify-center'}>
          {role === 'customer' && mode === 'daftar' ? t('Daftar') : t('Masuk')}
        </button>
        {role === 'customer' && (
          <button
            type="button"
            className="w-full text-sm text-cyan-700 mt-3"
            onClick={() => {
              setMode(mode === 'masuk' ? 'daftar' : 'masuk');
              setErr('');
            }}
          >
            {mode === 'masuk' ? t('Belum punya akun? Daftar') : t('Sudah punya akun? Masuk')}
          </button>
        )}
        {demo && (
          <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-2">
            <div>
              <b>{t('Mode demo.')}</b> {t('Data contoh hanya tersimpan di browser Anda.')}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => quick('seller')}
                className="flex-1 rounded-lg bg-amber-200 py-2 font-semibold"
              >
                {t('Coba sebagai Penjual')}
              </button>
              <button
                type="button"
                onClick={() => quick('customer')}
                className="flex-1 rounded-lg bg-amber-200 py-2 font-semibold"
              >
                {t('Coba sebagai Customer')}
              </button>
            </div>
            <div>
              {t('Penjual')}: <code>admin</code> / <code>{DEMO_ADMIN_PASS}</code> · {t('Customer')}:{' '}
              <code>{DEMO_CUSTOMER.username}</code> / <code>{DEMO_CUSTOMER.pass}</code>
            </div>
            <button type="button" className="underline" onClick={onResetDemo}>
              {t('Reset data demo')}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

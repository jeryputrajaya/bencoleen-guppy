import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import GuppyCatalog from './components/GuppyCatalog';
import BatchManager from './components/BatchManager';
import CareSchedule from './components/CareSchedule';
import FinanceManager from './components/finance/FinanceManager';
import Orders from './components/Orders';
import Customers from './components/Customers';
import Settings from './components/Settings';
import Login from './components/Login';
import CustomerApp from './components/CustomerApp';
import { useStore, seed, backupJSON, readJSON, resetAllData } from './utils/storage';
import { hash } from './utils/auth';
import { defaultSettings } from './utils/orders';
import { defaultAccounts } from './utils/finance';
import { DEMO_MODE, DEMO_ADMIN_PASS } from './config';
import { useLanguage } from './i18n/index.jsx';
import {
  isSupabaseConfigured,
  listProducts,
  listBatches,
  listOrders,
  listFinanceTransactions,
  getSettings,
  saveProduct,
  deleteProduct,
  saveBatch,
  deleteBatch,
  saveFinanceTransaction,
  deleteFinanceTransaction,
  updateOrder,
  deleteOrder,
  updateSettings,
  diffCollection,
  productToStrain,
  batchToApp,
  orderToApp,
  txToApp,
  appOrderPatchToRow,
} from './lib/db';
import { getAdminSession, signOutAdmin, changeAdminPassword } from './lib/auth';

// Mode normal: mulai kosong. Mode demo: terisi data contoh.
const S = DEMO_MODE ? seed() : { strains: [], batches: [], tx: [], users: [], orders: [] };
const ACCOUNTS = DEMO_MODE
  ? [
      { id: 'kas', name: 'Kas Tunai', opening: 500000 },
      { id: 'bank', name: 'Rekening Bank', opening: 1500000 },
      { id: 'ewallet', name: 'E-Wallet / QRIS', opening: 200000 },
    ]
  : defaultAccounts();

export default function App() {
  const { t } = useLanguage();
  const [full, setFull] = useState(false);
  const [session, setSession] = useStore('bg_session', null);
  const [seller, setSeller] = useStore('bg_seller', null);
  const [users, setUsers] = useStore('bg_users', S.users);
  const [orders, setOrders] = useStore('bg_orders', S.orders);
  const [strains, setStrains] = useStore('bg_strains', S.strains);
  const [batches, setBatches] = useStore('bg_batches', S.batches);
  const [tx, setTx] = useStore('bg_tx', S.tx);
  const [care, setCare] = useStore('bg_care', {});
  const [settings, setSettings] = useStore('bg_settings', defaultSettings());
  const [accounts, setAccounts] = useStore('bg_accounts', ACCOUNTS);
  const [debts, setDebts] = useStore('bg_debts', []);

  // Supabase wiring: when configured, collections load from Postgres and
  // every setX(nextArray) from components is diffed and persisted through
  // the db.js boundary. When unconfigured these wrappers are plain setters
  // and localStorage/demo behavior is exactly as before.
  const stateRef = useRef({});
  useEffect(() => {
    stateRef.current = { strains, batches, orders, tx, settings };
  }, [strains, batches, orders, tx, settings]);
  const syncCollection = useCallback((prev, next, save, remove) => {
    if (!isSupabaseConfigured) return;
    const { upserts, deletes } = diffCollection(prev, next);
    upserts.forEach((item) =>
      save(item).then(({ error }) => error && console.error('Supabase sync failed', error)),
    );
    deletes.forEach((item) =>
      remove(item.id).then(({ error }) => error && console.error('Supabase delete failed', error)),
    );
  }, []);
  const wrap = useCallback(
    (setter, key, save, remove) => (next) => {
      const prev = stateRef.current[key];
      const value = typeof next === 'function' ? next(prev) : next;
      setter(value);
      syncCollection(prev, value, save, remove);
    },
    [syncCollection],
  );
  const setStrainsSynced = wrap(setStrains, 'strains', saveProduct, deleteProduct);
  const setBatchesSynced = wrap(
    setBatches,
    'batches',
    (batch) => saveBatch(batch, strains),
    deleteBatch,
  );
  const setTxSynced = wrap(setTx, 'tx', saveFinanceTransaction, deleteFinanceTransaction);
  const setOrdersSynced = useCallback(
    (next) => {
      const prev = stateRef.current.orders;
      const value = typeof next === 'function' ? next(prev) : next;
      setOrders(value);
      if (!isSupabaseConfigured) return;
      const { upserts, deletes } = diffCollection(prev, value);
      // Existing orders: persist field changes. Brand-new orders are created
      // through create_order at checkout, never by direct insert here.
      upserts
        .filter((order) => prev.some((o) => o.id === order.id))
        .forEach((order) =>
          updateOrder(order.id, appOrderPatchToRow(order)).then(
            ({ error }) => error && console.error('Supabase order sync failed', error),
          ),
        );
      deletes.forEach((order) =>
        deleteOrder(order.id).then(({ error }) => error && console.error('Supabase order delete failed', error)),
      );
    },
    [setOrders],
  );
  const setSettingsSynced = useCallback(
    (next) => {
      const value = typeof next === 'function' ? next(stateRef.current.settings) : next;
      setSettings(value);
      if (isSupabaseConfigured)
        updateSettings(value).then(({ error }) => error && console.error('Supabase settings sync failed', error));
    },
    [setSettings],
  );

  // Initial load from Supabase (catalog/settings public; orders/finance
  // only return rows for an authenticated admin thanks to RLS).
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    (async () => {
      const [products, batchRows, settingsRow] = await Promise.all([listProducts(), listBatches(), getSettings()]);
      if (!products.error && products.data?.length) setStrains(products.data.map(productToStrain));
      if (!batchRows.error && batchRows.data?.length) setBatches(batchRows.data.map(batchToApp));
      if (!settingsRow.error && settingsRow.data) setSettings(settingsRow.data);
      const admin = await getAdminSession();
      if (admin.data) {
        setSession(admin.data);
        const [orderRows, txRows] = await Promise.all([listOrders(), listFinanceTransactions()]);
        if (!orderRows.error) setOrders(orderRows.data.map(orderToApp));
        if (!txRows.error) setTx(txRows.data.map(txToApp));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mode demo: password admin sudah ditentukan. Mode normal: penjual membuat password saat pertama kali.
  useEffect(() => {
    if (DEMO_MODE && !seller) hash(DEMO_ADMIN_PASS).then((pw) => setSeller({ pw }));
  }, [seller, setSeller]);
  useEffect(() => {
    const f = () => setFull(true);
    window.addEventListener('bg-storage-full', f);
    return () => window.removeEventListener('bg-storage-full', f);
  }, []);

  const backupData = { strains, batches, tx, care, orders, users, settings, accounts, debts };
  // Keluar cukup menghapus sesi: Routes di bawah otomatis mengarahkan ke /login
  const logout = async () => { await signOutAdmin(); setSession(null); };
  const changePw = async () => {
    if (isSupabaseConfigured) {
      const nw = prompt(t('Password baru (min. 6 karakter):'));
      if (!nw) return;
      const { error } = await changeAdminPassword(nw);
      return alert(error ? t('Gagal mengganti password') : t('Password diganti'));
    }
    const old = prompt(t('Password lama:'));
    if (old === null) return;
    if ((await hash(old)) !== seller.pw) return alert(t('Password lama salah'));
    const nw = prompt(t('Password baru (min. 6 karakter):'));
    if (!nw) return;
    if (nw.length < 6) return alert(t('Terlalu pendek (min. 6 karakter)'));
    setSeller({ pw: await hash(nw) });
    alert(t('Password diganti'));
  };
  const onRestore = async (file) => {
    try {
      const d = await readJSON(file);
      if (!confirm(t('Timpa semua data saat ini dengan file backup?'))) return;
      setStrains(d.strains || []);
      setBatches(d.batches || []);
      setTx(d.tx || []);
      setCare(d.care || {});
      setOrders(d.orders || []);
      setUsers(d.users || []);
      setSettings(d.settings || defaultSettings());
      setAccounts(d.accounts || defaultAccounts());
      setDebts(d.debts || []);
    } catch {
      alert(t('File backup tidak valid'));
    }
  };
  const resetDemo = () => {
    if (confirm(t('Reset semua data demo ke kondisi awal?'))) resetAllData();
  };

  const notices = (
    <>
      {DEMO_MODE && (
        <div className="bg-amber-300 text-black text-xs text-center py-1 font-semibold">
          {t('MODE DEMO · data contoh hanya tersimpan di browser Anda')}
        </div>
      )}
      {full && (
        <div className="fixed top-0 inset-x-0 z-[100] bg-red-600 text-white text-sm px-4 py-2 flex items-center justify-between gap-3">
          <span>
            {t(
              'Penyimpanan browser penuh, perubahan terbaru tidak tersimpan. Lakukan Backup JSON, lalu kecilkan atau hapus foto lama.',
            )}
          </span>
          <span className="flex gap-3 shrink-0">
            <button className="underline" onClick={() => backupJSON(backupData)}>
              {t('Backup sekarang')}
            </button>
            <button onClick={() => setFull(false)}>{t('Tutup')}</button>
          </span>
        </div>
      )}
    </>
  );

  // Belum login: semua alamat diarahkan ke /login
  if (!session) {
    return (
      <>
        {notices}
        <Routes>
          <Route
            path="/login"
            element={
              <Login
                seller={seller}
                users={users}
                setUsers={setUsers}
                onLogin={setSession}
                needSetup={!DEMO_MODE && !seller && !isSupabaseConfigured}
                onSetup={async (pw) => {
                  setSeller({ pw: await hash(pw) });
                  setSession({ role: 'seller', id: 'admin', name: 'Penjual' });
                }}
                demo={DEMO_MODE}
                onResetDemo={resetDemo}
              />
            }
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </>
    );
  }
  // Customer: hanya boleh ke /toko. Alamat lain (termasuk /admin) dikembalikan ke /toko
  if (session.role === 'customer') {
    return (
      <>
        {notices}
        <Routes>
          <Route
            path="/toko/:tab?"
            element={
              <CustomerApp
                session={session}
                strains={strains}
                batches={batches}
                orders={orders}
                setOrders={setOrdersSynced}
                settings={settings}
                onLogout={logout}
              />
            }
          />
          <Route path="*" element={<Navigate to="/toko" replace />} />
        </Routes>
      </>
    );
  }

  const newOrders = orders.filter((o) => o.status === 'Baru' || o.payStatus === 'Menunggu verifikasi').length;
  return (
    <div className="min-h-screen cyber">
      {notices}
      <Sidebar
        onLogout={logout}
        onChangePw={changePw}
        newOrders={newOrders}
        demo={DEMO_MODE}
        onResetDemo={resetDemo}
        onBackup={() => backupJSON(backupData)}
        onRestore={onRestore}
      />
      <main className="md:ml-60 p-4 pb-24 md:pb-6 max-w-6xl">
        <Routes>
          <Route
            path="/admin/dashboard"
            element={<Dashboard batches={batches} tx={tx} orders={orders} accounts={accounts} />}
          />
          <Route
            path="/admin/katalog"
            element={<GuppyCatalog strains={strains} setStrains={setStrainsSynced} batches={batches} />}
          />
          <Route
            path="/admin/batch"
            element={<BatchManager batches={batches} setBatches={setBatchesSynced} strains={strains} />}
          />
          <Route
            path="/admin/pesanan"
            element={
              <Orders
                orders={orders}
                setOrders={setOrdersSynced}
                accounts={accounts}
                tx={tx}
                setTx={setTxSynced}
                settings={settings}
              />
            }
          />
          <Route path="/admin/pelanggan" element={<Customers users={users} orders={orders} />} />
          <Route path="/admin/perawatan" element={<CareSchedule batches={batches} care={care} setCare={setCare} />} />
          <Route
            path="/admin/keuangan"
            element={
              <FinanceManager
                tx={tx}
                setTx={setTxSynced}
                accounts={accounts}
                setAccounts={setAccounts}
                debts={debts}
                setDebts={setDebts}
                orders={orders}
                strains={strains}
                batches={batches}
              />
            }
          />
          <Route path="/admin/pengaturan" element={<Settings settings={settings} setSettings={setSettingsSynced} />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

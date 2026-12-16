import { useEffect, useState } from 'react';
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
  const logout = () => setSession(null);
  const changePw = async () => {
    const old = prompt('Password lama:');
    if (old === null) return;
    if ((await hash(old)) !== seller.pw) return alert('Password lama salah');
    const nw = prompt('Password baru (min. 6 karakter):');
    if (!nw) return;
    if (nw.length < 6) return alert('Terlalu pendek (min. 6 karakter)');
    setSeller({ pw: await hash(nw) });
    alert('Password diganti');
  };
  const onRestore = async (file) => {
    try {
      const d = await readJSON(file);
      if (!confirm('Timpa semua data saat ini dengan file backup?')) return;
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
      alert('File backup tidak valid');
    }
  };
  const resetDemo = () => {
    if (confirm('Reset semua data demo ke kondisi awal?')) resetAllData();
  };

  const notices = (
    <>
      {DEMO_MODE && (
        <div className="bg-amber-300 text-black text-xs text-center py-1 font-semibold">
          MODE DEMO · data contoh hanya tersimpan di browser Anda
        </div>
      )}
      {full && (
        <div className="fixed top-0 inset-x-0 z-[100] bg-red-600 text-white text-sm px-4 py-2 flex items-center justify-between gap-3">
          <span>
            Penyimpanan browser penuh, perubahan terbaru tidak tersimpan. Lakukan Backup JSON, lalu kecilkan atau hapus
            foto lama.
          </span>
          <span className="flex gap-3 shrink-0">
            <button className="underline" onClick={() => backupJSON(backupData)}>
              Backup sekarang
            </button>
            <button onClick={() => setFull(false)}>Tutup</button>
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
                needSetup={!DEMO_MODE && !seller}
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
                setOrders={setOrders}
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
            element={<GuppyCatalog strains={strains} setStrains={setStrains} batches={batches} />}
          />
          <Route
            path="/admin/batch"
            element={<BatchManager batches={batches} setBatches={setBatches} strains={strains} />}
          />
          <Route
            path="/admin/pesanan"
            element={
              <Orders
                orders={orders}
                setOrders={setOrders}
                accounts={accounts}
                tx={tx}
                setTx={setTx}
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
                setTx={setTx}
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
          <Route path="/admin/pengaturan" element={<Settings settings={settings} setSettings={setSettings} />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

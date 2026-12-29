import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { uid, today } from '../../utils/storage';
import {
  fx,
  balances,
  periodRange,
  sumByType,
  totalsByCategory,
  fishPurchases,
  stockValue,
  outstanding,
  adjustOpening,
  newTxDraft,
} from '../../utils/finance';
import { btn, btn2 } from '../ui';
import OverviewTab from './OverviewTab';
import TransactionsTab from './TransactionsTab';
import AccountsTab from './AccountsTab';
import DebtsTab from './DebtsTab';
import ReportsTab from './ReportsTab';
import TxModal from './TxModal';
import SetBalanceModal from './SetBalanceModal';
import { useLanguage } from '../../i18n/index.jsx';

const TABS = [
  ['ringkasan', 'Ringkasan'],
  ['transaksi', 'Transaksi'],
  ['akun', 'Akun'],
  ['utang', 'Piutang & Hutang'],
  ['laporan', 'Laporan'],
];
const PERIODS = [
  ['bulan', 'Bulan ini'],
  ['lalu', 'Bulan lalu'],
  ['3bulan', '3 bulan'],
  ['tahun', 'Tahun ini'],
  ['semua', 'Semua'],
];

// Kerangka halaman Keuangan: memegang tab aktif, periode, dan dua jendela yang dipakai bersama.
// Isi tiap tab ada di file masing-masing; semua hitungan ada di utils/finance.js.
export default function FinanceManager({
  tx,
  setTx,
  accounts,
  setAccounts,
  debts,
  setDebts,
  orders,
  strains = [],
  batches = [],
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState('ringkasan');
  const [per, setPer] = useState('bulan');
  const [form, setForm] = useState(null); // formulir transaksi (null = tertutup)
  const [setBal, setSetBal] = useState(null); // jendela setel saldo

  const [from, to] = periodRange(per);
  const all = useMemo(() => tx.map(fx), [tx]);
  const inP = all.filter((t) => t.date >= from && t.date <= to);
  const income = sumByType(inP, 'in');
  const expense = sumByType(inP, 'out');
  const bal = balances(accounts, tx);
  const totalBal = Object.values(bal).reduce((s, v) => s + v, 0);
  const accName = (id) => accounts.find((a) => a.id === id)?.name || t('(akun dihapus)');
  const byCat = (ty) => totalsByCategory(inP, ty);

  const openSetBalance = (acc) => setSetBal({ acc, actual: String(bal[acc.id] || 0) });
  const saveBal = () => {
    const actual = +setBal.actual;
    if (isNaN(actual) || setBal.actual === '') return alert(t('Isi saldo sebenarnya'));
    setAccounts(adjustOpening(accounts, setBal.acc.id, actual, bal[setBal.acc.id]));
    setSetBal(null);
  };

  const newTx = (type) => setForm(newTxDraft(type, accounts, today()));
  const saveTx = () => {
    const f = form;
    if (!(+f.total > 0)) return alert(t('Nominal harus lebih dari 0'));
    if (f.type === 'transfer' && f.accountId === f.toAccountId) return alert(t('Akun asal dan tujuan harus berbeda'));
    if (f.type !== 'transfer' && !f.item.trim()) return alert(t('Keterangan wajib diisi'));
    const rec = {
      ...f,
      total: +f.total,
      qty: +f.qty || 1,
      item: f.type === 'transfer' ? f.item || 'Transfer antar akun' : f.item,
    };
    setTx(f.id ? tx.map((t) => (t.id === f.id ? rec : t)) : [...tx, { ...rec, id: uid() }]);
    setForm(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-xl font-bold">{t('Keuangan')}</h1>
        <div className="flex gap-2">
          <button
            className={btn}
            onClick={() => {
              setTab('transaksi');
              newTx('in');
            }}
          >
            <Plus size={16} />
            {t('Pemasukan')}
          </button>
          <button
            className={btn2}
            onClick={() => {
              setTab('transaksi');
              newTx('out');
            }}
          >
            <Plus size={16} />
            {t('Pengeluaran')}
          </button>
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-2 rounded-xl text-sm whitespace-nowrap ${tab === k ? 'bg-cyan-600 text-white' : 'bg-white'}`}
          >
            {t(l)}
          </button>
        ))}
      </div>
      {['ringkasan', 'transaksi', 'laporan'].includes(tab) && (
        <div className="flex gap-1 flex-wrap">
          {PERIODS.map(([k, l]) => (
            <button
              key={k}
              onClick={() => setPer(k)}
              className={`px-3 py-1.5 rounded-full text-xs ${per === k ? 'bg-teal-600 text-white' : 'bg-white border'}`}
            >
              {t(l)}
            </button>
          ))}
        </div>
      )}

      {tab === 'ringkasan' && (
        <OverviewTab
          accounts={accounts}
          bal={bal}
          income={income}
          expense={expense}
          totalBal={totalBal}
          byCat={byCat}
          fishBuy={fishPurchases(inP)}
          stockValue={stockValue(batches, strains)}
          piutang={outstanding(debts, 'piutang')}
          hutang={outstanding(debts, 'hutang')}
          onSetBalance={openSetBalance}
        />
      )}
      {tab === 'transaksi' && (
        <TransactionsTab
          all={all}
          from={from}
          to={to}
          accounts={accounts}
          accName={accName}
          tx={tx}
          setTx={setTx}
          onEdit={(t) => setForm({ ...t })}
          onTransfer={() => newTx('transfer')}
        />
      )}
      {tab === 'akun' && (
        <AccountsTab accounts={accounts} setAccounts={setAccounts} all={all} bal={bal} onSetBalance={openSetBalance} />
      )}
      {tab === 'utang' && <DebtsTab debts={debts} setDebts={setDebts} tx={tx} setTx={setTx} accounts={accounts} />}
      {tab === 'laporan' && (
        <ReportsTab
          per={per}
          from={from}
          to={to}
          byCat={byCat}
          income={income}
          expense={expense}
          orders={orders}
          all={all}
        />
      )}

      {form && <TxModal form={form} setForm={setForm} accounts={accounts} onSave={saveTx} />}
      {setBal && <SetBalanceModal setBal={setBal} setSetBal={setSetBal} bal={bal} onSave={saveBal} />}
    </div>
  );
}

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { uid, today, rupiah } from '../../utils/storage';
import { Modal, Field, inp, btn, btn2, card } from '../ui';
import { useLanguage } from '../../i18n/index.jsx';

// Tab Piutang dan Hutang. Pembayaran otomatis tercatat sebagai transaksi.
export default function DebtsTab({ debts, setDebts, tx, setTx, accounts }) {
  const { t } = useLanguage();
  const [dform, setDform] = useState(null);
  const [pay, setPay] = useState(null);

  const saveDebt = () => {
    if (!dform.party.trim() || !(+dform.amount > 0)) return alert(t('Nama pihak dan nominal wajib diisi'));
    setDebts([
      ...debts,
      {
        id: uid(),
        kind: dform.kind,
        party: dform.party,
        amount: +dform.amount,
        paid: 0,
        due: dform.due,
        note: dform.note,
        date: today(),
      },
    ]);
    setDform(null);
  };
  const savePay = () => {
    const d = pay.debt,
      amt = Math.min(+pay.amount || 0, d.amount - d.paid);
    if (amt <= 0) return;
    setTx([
      ...tx,
      {
        id: uid(),
        type: d.kind === 'piutang' ? 'in' : 'out',
        date: today(),
        accountId: pay.accountId,
        category: d.kind === 'piutang' ? 'Penjualan' : 'Lainnya',
        party: d.party,
        item: `Pelunasan ${d.kind}: ${d.note || d.party}`,
        qty: 1,
        total: amt,
        ref: d.id,
      },
    ]);
    setDebts(debts.map((x) => (x.id === d.id ? { ...x, paid: x.paid + amt } : x)));
    setPay(null);
  };

  return (
    <>
      <>
        <div className="flex gap-2">
          <button
            className={btn}
            onClick={() => setDform({ kind: 'piutang', party: '', amount: '', due: '', note: '' })}
          >
            <Plus size={16} />
            {t('Piutang')}
          </button>
          <button
            className={btn2}
            onClick={() => setDform({ kind: 'hutang', party: '', amount: '', due: '', note: '' })}
          >
            <Plus size={16} />
            {t('Hutang')}
          </button>
        </div>
        <div className={card + ' !p-0 divide-y'}>
          {debts.map((d) => {
            const rest = d.amount - d.paid;
            return (
              <div key={d.id} className="p-3 text-sm flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium">
                    {d.kind === 'piutang' ? t('Piutang') : t('Hutang')} · {d.party}
                  </div>
                  <div className="text-xs text-slate-500">
                    {d.note || '-'}
                    {d.due ? ` · ${t('jatuh tempo')} ${d.due}` : ''}
                    {d.due && rest > 0 && d.due < today() ? ` · ${t('TERLAMBAT')}` : ''}
                  </div>
                  <div className="text-xs">
                    {t('Total')} {rupiah(d.amount)} · {t('Terbayar')} {rupiah(d.paid)} ·{' '}
                    <b>
                      {t('Sisa')} {rupiah(rest)}
                    </b>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  {rest > 0 ? (
                    <button
                      className={btn2}
                      onClick={() => setPay({ debt: d, amount: rest, accountId: accounts[0]?.id })}
                    >
                      {d.kind === 'piutang' ? t('Terima') : t('Bayar')}
                    </button>
                  ) : (
                    <span className="text-green-600 text-xs self-center">{t('Lunas')}</span>
                  )}
                  <button
                    className="text-slate-400"
                    onClick={() => confirm(t('Hapus catatan?')) && setDebts(debts.filter((x) => x.id !== d.id))}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
          {!debts.length && <p className="p-4 text-sm text-slate-500">{t('Belum ada catatan piutang atau hutang.')}</p>}
        </div>
      </>
      {dform && (
        <Modal title={dform.kind === 'piutang' ? t('Catat Piutang') : t('Catat Hutang')} onClose={() => setDform(null)}>
          <Field label={dform.kind === 'piutang' ? t('Nama customer') : t('Nama pemberi hutang / toko')}>
            <input
              className={inp}
              value={dform.party}
              onChange={(e) => setDform({ ...dform, party: e.target.value })}
            />
          </Field>
          <Field label={t('Nominal (Rp)')}>
            <input
              type="number"
              className={inp}
              value={dform.amount}
              onChange={(e) => setDform({ ...dform, amount: e.target.value })}
            />
          </Field>
          <Field label={t('Jatuh tempo (opsional)')}>
            <input
              type="date"
              className={inp}
              value={dform.due}
              onChange={(e) => setDform({ ...dform, due: e.target.value })}
            />
          </Field>
          <Field label={t('Catatan')}>
            <input className={inp} value={dform.note} onChange={(e) => setDform({ ...dform, note: e.target.value })} />
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={saveDebt}>
            {t('Simpan')}
          </button>
        </Modal>
      )}
      {pay && (
        <Modal
          title={pay.debt.kind === 'piutang' ? t('Terima pembayaran') : t('Bayar hutang')}
          onClose={() => setPay(null)}
        >
          <Field label={t('Nominal (Rp)')}>
            <input
              type="number"
              className={inp}
              value={pay.amount}
              onChange={(e) => setPay({ ...pay, amount: e.target.value })}
            />
          </Field>
          <Field label={t('Akun')}>
            <select
              className={inp}
              value={pay.accountId}
              onChange={(e) => setPay({ ...pay, accountId: e.target.value })}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={savePay}>
            {t('Simpan dan catat di transaksi')}
          </button>
        </Modal>
      )}
    </>
  );
}

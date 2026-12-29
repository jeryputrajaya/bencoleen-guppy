import { useState } from 'react';
import { Trash2, FileText, MessageCircle, Check, X } from 'lucide-react';
import { uid, today, rupiah } from '../utils/storage';
import { ORDER_STEPS, PAY_BADGE, STATUS_BADGE, normalizeOrder, itemsText, waNumber } from '../utils/orders';
import Invoice from './Invoice';
import { Modal, Field, inp, btn, btn2, card, SearchBar } from './ui';
import { useLanguage } from '../i18n/index.jsx';

export default function Orders({ orders, setOrders, accounts, tx, setTx, settings }) {
  const { t } = useLanguage();
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const [ps, setPs] = useState('');
  const [sel, setSel] = useState(null);
  const [acc, setAcc] = useState(null);
  const [inv, setInv] = useState(null);
  const [ship, setShip] = useState({ courier: '', resi: '' });

  const all = orders.map(normalizeOrder).sort((a, b) => b.date.localeCompare(a.date));
  const list = all.filter(
    (o) =>
      (o.no + o.customerName + itemsText(o)).toLowerCase().includes(q.toLowerCase()) &&
      (!st || o.status === st) &&
      (!ps || o.payStatus === ps),
  );
  const cur = sel ? all.find((o) => o.id === sel) : null;
  const log = (o, msg) => [...(o.history || []), { t: new Date().toLocaleString('id-ID'), msg }];
  const patch = (o, changes, msg) =>
    setOrders(
      orders.map((x) =>
        x.id === o.id ? { ...normalizeOrder(x), ...changes, history: log(normalizeOrder(x), msg) } : x,
      ),
    );
  const count = (s) => all.filter((o) => o.status === s).length;

  const markPaid = (o, accountId) => {
    if (!tx.some((t) => t.ref === o.id)) {
      const add = [];
      const sales = o.total - (o.shipping?.fee || 0);
      if (sales > 0)
        add.push({
          id: uid(),
          type: 'in',
          date: today(),
          accountId,
          category: 'Penjualan',
          party: o.customerName,
          item: `${o.no} ${itemsText(o)}`,
          qty: 1,
          total: sales,
          ref: o.id,
        });
      if (o.shipping?.fee > 0)
        add.push({
          id: uid(),
          type: 'in',
          date: today(),
          accountId,
          category: 'Ongkir Diterima',
          party: o.customerName,
          item: `Ongkir ${o.no}`,
          qty: 1,
          total: o.shipping.fee,
          ref: o.id,
        });
      if (add.length) setTx([...tx, ...add]);
    }
    patch(
      o,
      { payStatus: 'Lunas', paidAt: today(), accountId },
      t('Pembayaran diverifikasi: Lunas (tercatat di Keuangan)'),
    );
    setAcc(null);
  };
  const setStatus = (o, s) => {
    if (s === 'Batal') {
      if (!confirm(t('Batalkan pesanan ini?'))) return;
      if (
        o.payStatus === 'Lunas' &&
        o.total > 0 &&
        !tx.some((t) => t.ref === o.id + '-refund') &&
        confirm(t('Pesanan sudah lunas. Catat pengembalian dana ke customer sebagai pengeluaran di Keuangan?'))
      ) {
        setTx([
          ...tx,
          {
            id: uid(),
            type: 'out',
            date: today(),
            accountId: o.accountId || accounts[0]?.id,
            category: 'Lainnya',
            party: o.customerName,
            item: `Refund ${o.no}`,
            qty: 1,
            total: o.total,
            ref: o.id + '-refund',
          },
        ]);
      }
    }
    patch(o, { status: s }, `${t('Status')}: ${t(s)}`);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{t('Pesanan Customer')}</h1>
      <div className="flex flex-wrap gap-2 text-xs">
        {ORDER_STEPS.map((s) => (
          <span key={s} className={`px-3 py-1 rounded-full ${STATUS_BADGE[s]}`}>
            {t(s)}: {count(s)}
          </span>
        ))}
        <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700">
          {t('Cek pembayaran:')} {all.filter((o) => o.payStatus === 'Menunggu verifikasi').length}
        </span>
      </div>
      <div className="flex flex-col md:flex-row gap-2">
        <SearchBar value={q} onChange={setQ} placeholder={t('Cari no. invoice / customer / strain...')} />
        <select className={inp + ' !mt-0 md:!w-auto'} value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">{t('Semua status')}</option>
          {[...ORDER_STEPS, 'Batal'].map((s) => (
            <option key={s} value={s}>
              {t(s)}
            </option>
          ))}
        </select>
        <select className={inp + ' !mt-0 md:!w-auto'} value={ps} onChange={(e) => setPs(e.target.value)}>
          <option value="">{t('Semua pembayaran')}</option>
          {Object.keys(PAY_BADGE).map((s) => (
            <option key={s} value={s}>
              {t(s)}
            </option>
          ))}
        </select>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        {list.map((o) => (
          <div
            key={o.id}
            className={card + ' cursor-pointer hover:shadow-md'}
            onClick={() => {
              setSel(o.id);
              setShip({ courier: o.courier || '', resi: o.resi || '' });
            }}
          >
            <div className="flex justify-between gap-2">
              <div>
                <div className="font-bold">{o.no}</div>
                <div className="text-sm">{o.customerName}</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className={`text-xs px-2 py-1 rounded-full ${STATUS_BADGE[o.status]}`}>{t(o.status)}</span>
                <span className={`text-xs px-2 py-1 rounded-full ${PAY_BADGE[o.payStatus]}`}>{t(o.payStatus)}</span>
              </div>
            </div>
            <div className="text-sm text-slate-600 mt-2">{itemsText(o)}</div>
            <div className="flex justify-between text-sm mt-1">
              <span className="text-xs text-slate-500">{o.date}</span>
              <b>{o.total ? rupiah(o.total) : '-'}</b>
            </div>
          </div>
        ))}
      </div>
      {!list.length && <p className="text-sm text-slate-500">{t('Belum ada pesanan.')}</p>}

      {cur && (
        <Modal title={`${t('Pesanan')} ${cur.no}`} onClose={() => setSel(null)}>
          <div className="text-sm space-y-3">
            <div>
              <b>{cur.customerName}</b> · {cur.phone || '-'}
              <div className="text-slate-600">{cur.address || t('Ambil di tempat / alamat belum diisi')}</div>
            </div>
            <table className="w-full">
              <tbody>
                {cur.items.map((i, k) => (
                  <tr key={k} className="border-b">
                    <td className="py-1">{i.strain}</td>
                    <td>
                      {i.qty} {t('pasang')}
                    </td>
                    <td className="text-right">{rupiah(i.price * i.qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-right">
              {t('Ongkir')} ({cur.shipping?.name}): {rupiah(cur.shipping?.fee)}
              {cur.discount > 0 && (
                <>
                  {' '}
                  · {t('Diskon:')} -{rupiah(cur.discount)}
                </>
              )}
              <div className="font-bold text-base">
                {t('Total')} {rupiah(cur.total)}
              </div>
            </div>
            {cur.note && (
              <div className="bg-slate-50 rounded-lg p-2">
                {t('Catatan:')} {cur.note}
              </div>
            )}

            <div className="border rounded-xl p-3 space-y-2">
              <div>
                {t('Pembayaran:')} <b>{cur.payMethod?.label || '-'}</b>{' '}
                <span className={`text-xs px-2 py-1 rounded-full ${PAY_BADGE[cur.payStatus]}`}>{t(cur.payStatus)}</span>
              </div>
              {cur.proof && (
                <a href={cur.proof} target="_blank" rel="noreferrer">
                  <img src={cur.proof} alt={t('Bukti')} className="max-h-52 rounded-lg border" />
                </a>
              )}
              {cur.payStatus === 'Lunas' && (
                <div className="text-green-700">
                  {t('Lunas')} {cur.paidAt} · {t('masuk ke')}{' '}
                  {accounts.find((a) => a.id === cur.accountId)?.name || '-'}
                </div>
              )}
              {cur.payStatus !== 'Lunas' && cur.status !== 'Batal' && (
                <div className="flex gap-2 flex-wrap">
                  <button className={btn} onClick={() => setAcc({ order: cur, id: accounts[0]?.id })}>
                    <Check size={14} />
                    {cur.payStatus === 'COD' ? t('Terima pembayaran COD') : t('Tandai lunas')}
                  </button>
                  {cur.payStatus === 'Menunggu verifikasi' && (
                    <button
                      className={btn2}
                      onClick={() => patch(cur, { payStatus: 'Gagal' }, t('Bukti pembayaran ditolak'))}
                    >
                      <X size={14} />
                      {t('Tolak bukti')}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div>
              <div className="font-semibold mb-1">{t('Status pesanan')}</div>
              <div className="flex gap-2 flex-wrap">
                {ORDER_STEPS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatus(cur, s)}
                    className={`px-3 py-1.5 rounded-lg text-xs ${cur.status === s ? 'bg-cyan-600 text-white' : 'bg-slate-100'}`}
                  >
                    {t(s)}
                  </button>
                ))}
                <button
                  onClick={() => setStatus(cur, 'Batal')}
                  className={`px-3 py-1.5 rounded-lg text-xs ${cur.status === 'Batal' ? 'bg-red-600 text-white' : 'bg-red-50 text-red-600'}`}
                >
                  {t('Batal')}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('Kurir / ekspedisi')}>
                <input
                  className={inp}
                  value={ship.courier}
                  onChange={(e) => setShip({ ...ship, courier: e.target.value })}
                />
              </Field>
              <Field label={t('No. resi')}>
                <input className={inp} value={ship.resi} onChange={(e) => setShip({ ...ship, resi: e.target.value })} />
              </Field>
            </div>
            <button
              className={btn2}
              onClick={() =>
                patch(
                  cur,
                  { courier: ship.courier, resi: ship.resi },
                  `${t('Resi disimpan')}: ${ship.courier} ${ship.resi}`,
                )
              }
            >
              {t('Simpan resi')}
            </button>

            <div className="flex gap-2 flex-wrap">
              <button className={btn2} onClick={() => setInv(cur)}>
                <FileText size={14} />
                {t('Invoice')}
              </button>
              {cur.phone && (
                <a
                  className={btn2 + ' text-green-700'}
                  target="_blank"
                  rel="noreferrer"
                  href={`https://wa.me/${waNumber(cur.phone)}?text=${encodeURIComponent(
                    `${t('Halo')} ${cur.customerName}, ${t('pesanan')} ${cur.no} ${t('di')} ${settings.shopName}: ${t('status')} ${t(cur.status)}.${cur.resi ? ` ${t('Resi')} ${cur.courier} ${cur.resi}.` : ''}`,
                  )}`}
                >
                  <MessageCircle size={14} />
                  {t('WA customer')}
                </a>
              )}
              <button
                className={btn2 + ' text-red-600'}
                onClick={() => {
                  if (confirm(t('Hapus pesanan ini?'))) {
                    setOrders(orders.filter((x) => x.id !== cur.id));
                    setSel(null);
                  }
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
            {!!cur.history?.length && (
              <details className="text-xs text-slate-500">
                <summary className="cursor-pointer">{t('Riwayat')}</summary>
                {cur.history.map((h, i) => (
                  <div key={i}>
                    {h.t} — {h.msg}
                  </div>
                ))}
              </details>
            )}
          </div>
        </Modal>
      )}
      {acc && (
        <Modal title={t('Catat pembayaran masuk')} onClose={() => setAcc(null)}>
          <p className="text-sm mb-3">
            {t('Uang')} {rupiah(acc.order.total)} {t('dari')} {acc.order.customerName} {t('masuk ke akun mana?')}
          </p>
          <Field label={t('Akun penerima')}>
            <select className={inp} value={acc.id} onChange={(e) => setAcc({ ...acc, id: e.target.value })}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={() => markPaid(acc.order, acc.id)}>
            {t('Konfirmasi lunas')}
          </button>
        </Modal>
      )}
      {inv && <Invoice order={inv} settings={settings} onClose={() => setInv(null)} />}
    </div>
  );
}

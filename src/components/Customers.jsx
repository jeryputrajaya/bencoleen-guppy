import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { rupiah } from '../utils/storage';
import { normalizeOrder, itemsText, waNumber } from '../utils/orders';
import { Modal, card, btn2, SearchBar } from './ui';

export default function Customers({ users, orders }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const all = orders.map(normalizeOrder);
  const rows = users
    .map((u) => {
      const mine = all.filter((o) => o.customerId === u.id).sort((a, b) => b.date.localeCompare(a.date));
      const spent = mine.filter((o) => o.payStatus === 'Lunas').reduce((s, o) => s + o.total, 0);
      return {
        ...u,
        mine,
        spent,
        phone: mine.find((o) => o.phone)?.phone || '',
        address: mine.find((o) => o.address)?.address || '',
      };
    })
    .filter((r) => (r.name + r.username + r.phone).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.spent - a.spent);
  const cur = rows.find((r) => r.id === sel);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Pelanggan ({users.length})</h1>
      <SearchBar value={q} onChange={setQ} placeholder="Cari nama / username / HP..." />
      <div className="grid md:grid-cols-2 gap-3">
        {rows.map((r) => (
          <div key={r.id} className={card + ' cursor-pointer hover:shadow-md'} onClick={() => setSel(r.id)}>
            <div className="font-bold">
              {r.name} <span className="text-xs text-slate-500 font-normal">@{r.username}</span>
            </div>
            <div className="text-xs text-slate-500">{r.phone || 'Belum ada nomor HP'}</div>
            <div className="flex justify-between text-sm mt-2">
              <span>{r.mine.length} pesanan</span>
              <b>{rupiah(r.spent)}</b>
            </div>
          </div>
        ))}
      </div>
      {!rows.length && <p className="text-sm text-slate-500">Belum ada pelanggan terdaftar.</p>}
      {cur && (
        <Modal title={cur.name} onClose={() => setSel(null)}>
          <div className="text-sm space-y-2">
            <div>
              @{cur.username} · {cur.phone || '-'}
            </div>
            <div className="text-slate-600">{cur.address || '-'}</div>
            <div>
              Total belanja lunas: <b>{rupiah(cur.spent)}</b>
            </div>
            {cur.phone && (
              <a
                className={btn2 + ' text-green-700'}
                target="_blank"
                rel="noreferrer"
                href={`https://wa.me/${waNumber(cur.phone)}`}
              >
                <MessageCircle size={14} />
                Chat WhatsApp
              </a>
            )}
            <div className="font-semibold pt-2">Riwayat pesanan</div>
            {cur.mine.map((o) => (
              <div key={o.id} className="border-b py-1 flex justify-between gap-2">
                <span>
                  {o.no} · {itemsText(o)}
                </span>
                <span className="text-xs">
                  {o.status} / {o.payStatus}
                </span>
              </div>
            ))}
            {!cur.mine.length && <p className="text-slate-500">Belum pernah memesan.</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}

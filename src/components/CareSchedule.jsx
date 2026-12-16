import { useState } from 'react';
import { today, status } from '../utils/storage';
import { inp, card, SearchBar } from './ui';

const KEGIATAN = [
  ['am', 'Pakan Pagi'],
  ['pm', 'Pakan Sore'],
  ['wc', 'Ganti Air'],
];

export default function CareSchedule({ batches, care, setCare }) {
  const [date, setDate] = useState(today());
  const [q, setQ] = useState('');
  const tanks = [...new Set(batches.filter((b) => status(b) !== 'Terjual/Habis' && b.tank).map((b) => b.tank))]
    .filter((t) => t.toLowerCase().includes(q.toLowerCase()))
    .sort();
  const get = (t, k) => !!care[`${date}|${t}|${k}`];
  const toggle = (t, k) => setCare({ ...care, [`${date}|${t}|${k}`]: !get(t, k) });
  const done = tanks.reduce((s, t) => s + KEGIATAN.filter(([k]) => get(t, k)).length, 0);
  const total = tanks.length * 3;
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Jadwal Perawatan Harian</h1>
      <div className="flex gap-2">
        <input type="date" className={inp + ' !mt-0 !w-auto'} value={date} onChange={(e) => setDate(e.target.value)} />
        <SearchBar value={q} onChange={setQ} placeholder="Cari rak / tank..." />
      </div>
      <div className={card}>
        <div className="text-sm mb-1">
          Progres:{' '}
          <b>
            {done}/{total}
          </b>
        </div>
        <div className="h-2 bg-slate-100 rounded-full">
          <div className="h-2 bg-teal-500 rounded-full" style={{ width: total ? (done / total) * 100 + '%' : 0 }} />
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        {tanks.map((t) => (
          <div key={t} className={card}>
            <div className="font-semibold mb-2">{t}</div>
            <div className="flex flex-wrap gap-2">
              {KEGIATAN.map(([k, l]) => (
                <label
                  key={k}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm cursor-pointer ${get(t, k) ? 'bg-teal-50 border-teal-300 text-teal-700' : 'border-slate-200'}`}
                >
                  <input type="checkbox" checked={get(t, k)} onChange={() => toggle(t, k)} />
                  {l}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!tanks.length && (
        <p className="text-sm text-slate-500">Belum ada tank aktif. Tambahkan batch dengan lokasi tank.</p>
      )}
    </div>
  );
}

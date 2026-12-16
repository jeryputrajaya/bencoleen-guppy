import { rupiah } from '../../utils/storage';

// Batang horizontal per kategori. rows = [['Pakan', 200000], ...] sudah terurut
export default function CatBars({ rows, color }) {
  const max = rows[0]?.[1] || 1;
  return rows.length ? (
    rows.map(([k, v]) => (
      <div key={k} className="mb-2">
        <div className="flex justify-between text-sm">
          <span>{k}</span>
          <b>{rupiah(v)}</b>
        </div>
        <div className="h-2 bg-slate-100 rounded-full">
          <div className={`h-2 rounded-full ${color}`} style={{ width: (v / max) * 100 + '%' }} />
        </div>
      </div>
    ))
  ) : (
    <p className="text-sm text-slate-500">Belum ada data pada periode ini.</p>
  );
}

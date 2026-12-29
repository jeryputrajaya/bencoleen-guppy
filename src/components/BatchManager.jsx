import { useState } from 'react';
import { Plus, Skull, Scissors, Tag, Trash2, FileDown, Pencil, CalendarDays, MapPin } from 'lucide-react';
import { uid, today, ageText, ageDays, fmtDate, alive, survival, status, exportCSV } from '../utils/storage';
import { Modal, Field, inp, btn, SearchBar } from './ui';
import { useLanguage } from '../i18n/index.jsx';

const NEON = {
  Burayak: '#38bdf8',
  Pembesaran: '#facc15',
  'Perlu Sortir': '#fb923c',
  'Siap Jual': '#22ff88',
  'Terjual/Habis': '#64748b',
};
const STATUSES = Object.keys(NEON);

export default function BatchManager({ batches, setBatches, strains }) {
  const { t } = useLanguage();
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const [form, setForm] = useState(null);
  const [sort, setSort] = useState(null);
  const nextCode = () => {
    const nums = batches.map((b) => parseInt(String(b.code).replace(/\D/g, ''), 10)).filter((n) => !isNaN(n));
    return 'BG-' + String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0');
  };
  const upd = (id, patch) => setBatches(batches.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const list = [...batches]
    .filter(
      (b) => (b.code + b.strain + (b.tank || '')).toLowerCase().includes(q.toLowerCase()) && (!st || status(b) === st),
    )
    .sort((a, b) => b.birth.localeCompare(a.birth));
  const active = batches.filter((b) => status(b) !== 'Terjual/Habis');

  const openNew = () =>
    setForm({
      code: nextCode(),
      strain: strains[0]?.name || '',
      birth: today(),
      count: '',
      dead: '0',
      sire: '',
      dam: '',
      tank: '',
      note: '',
    });
  const openEdit = (b) =>
    setForm({
      ...b,
      count: String(b.count),
      dead: String(b.dead || 0),
      sire: b.sire || '',
      dam: b.dam || '',
      tank: b.tank || '',
      note: b.note || '',
    });
  const save = () => {
    const count = +form.count,
      dead = +form.dead || 0;
    if (!form.strain.trim()) return alert(t('Jenis / strain wajib diisi'));
    if (!form.birth) return alert(t('Tanggal lahir wajib diisi'));
    if (!(count > 0)) return alert(t('Jumlah lahir harus lebih dari 0'));
    if (dead < 0 || dead > count) return alert(t('Jumlah mati tidak boleh lebih besar dari jumlah lahir'));
    const rec = { ...form, count, dead };
    setBatches(
      form.id
        ? batches.map((b) => (b.id === form.id ? { ...b, ...rec } : b))
        : [...batches, { ...rec, id: uid(), sorted: null, sold: false }],
    );
    setForm(null);
  };
  const mort = (b) => {
    const n = parseInt(prompt(`${t('Berapa ekor yang mati di')} ${b.code}? (${t('hidup')}: ${alive(b)})`, '1'), 10);
    if (n > 0) upd(b.id, { dead: Math.min(b.count, (b.dead || 0) + n) });
  };
  const saveSort = () => {
    const s = Object.fromEntries(Object.entries(sort.v).map(([k, v]) => [k, +v || 0]));
    upd(sort.id, { sorted: s });
    setSort(null);
  };
  const exp = () =>
    exportCSV(
      'batch-ikan',
      batches.map((b) => ({
        Kode: b.code,
        Strain: b.strain,
        Tanggal_Lahir: b.birth,
        Umur: ageText(b.birth),
        Umur_Hari: ageDays(b.birth),
        Jumlah_Lahir: b.count,
        Mati: b.dead,
        Hidup: alive(b),
        Survival_Persen: survival(b),
        Indukan_Jantan: b.sire,
        Indukan_Betina: b.dam,
        Lokasi: b.tank,
        Status: status(b),
        Catatan: b.note,
      })),
    );
  const F = (k, label, type = 'text', extra = {}) => (
    <Field label={label}>
      <input
        type={type}
        className={inp}
        value={form[k]}
        onChange={(e) => setForm({ ...form, [k]: e.target.value })}
        {...extra}
      />
    </Field>
  );
  const Lbl = ({ children }) => (
    <div className="cy-mono text-[10px] tracking-[.2em] text-slate-400 uppercase">{children}</div>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <div className="cy-mono text-xs tracking-[.25em] text-cyan-600">{t('// BATCH_KELAHIRAN')}</div>
          <h1 className="text-2xl font-bold mt-1">{t('Batch Kelahiran')}</h1>
          <div className="flex gap-2 mt-2 cy-mono text-xs">
            <span
              className="px-2.5 py-1 rounded-md border"
              style={{ borderColor: 'rgba(0,255,225,.3)', color: '#22e5ff' }}
            >
              {t('AKTIF')} {active.length}
            </span>
            <span
              className="px-2.5 py-1 rounded-md border"
              style={{ borderColor: 'rgba(34,255,136,.35)', color: '#22ff88' }}
            >
              {t('HIDUP')} {active.reduce((sum, b) => sum + alive(b), 0)}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="cy-btn" onClick={exp}>
            <FileDown size={16} />
            CSV
          </button>
          <button className={btn} onClick={openNew}>
            <Plus size={16} />
            {t('Batch baru')}
          </button>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <SearchBar value={q} onChange={setQ} placeholder={t('Cari strain, lokasi, atau kode...')} />
        <select className={inp + ' !mt-0 sm:!w-auto'} value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">{t('Semua status')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(s)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid xl:grid-cols-2 gap-5">
        {list.map((b) => {
          const s = status(b),
            c = NEON[s],
            a = ageDays(b.birth),
            sv = survival(b),
            sold = s === 'Terjual/Habis';
          const svc = sv >= 80 ? '#22ff88' : sv >= 60 ? '#facc15' : '#ff3b6b';
          const filled = Math.min(30, Math.ceil(a / 3));
          return (
            <div key={b.id} className="cy-card p-5" style={{ '--accent': c }}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="cy-led" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />
                    <span className="cy-mono text-xs font-bold tracking-widest" style={{ color: c }}>
                      {b.code}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white mt-1 leading-snug">{b.strain}</h3>
                </div>
                <span
                  className="cy-mono shrink-0 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-md border"
                  style={{ color: c, borderColor: c + '66', background: c + '1a' }}
                >
                  {t(s)}
                </span>
              </div>

              <div
                className="mt-4 rounded-xl p-4 border"
                style={{ background: 'rgba(0,255,225,.04)', borderColor: 'rgba(0,255,225,.14)' }}
              >
                <div className="flex items-center gap-2 cy-mono text-xs text-slate-400">
                  <CalendarDays size={14} />
                  {t('LAHIR')} · {fmtDate(b.birth)}
                </div>
                <div
                  className="cy-title text-3xl font-extrabold mt-1"
                  style={{ color: c, textShadow: `0 0 18px ${c}88` }}
                >
                  {ageText(b.birth)}
                </div>
                <div className="cy-mono text-xs text-slate-400">
                  T+{a} {t('HARI')}
                </div>
                {!sold && (
                  <>
                    <div className="mt-3 flex gap-[3px]">
                      {Array.from({ length: 30 }, (_, i) => (
                        <span
                          key={i}
                          className="h-2 flex-1 rounded-[2px]"
                          style={
                            i < filled
                              ? { background: c, boxShadow: `0 0 6px ${c}` }
                              : { background: 'rgba(255,255,255,.08)' }
                          }
                        />
                      ))}
                    </div>
                    <div className="relative flex justify-between cy-mono text-[10px] text-slate-400 mt-1.5">
                      <span>{t('LAHIR')}</span>
                      <span className="absolute left-[33%]">{t('SORTIR 30H')}</span>
                      <span>{t('SIAP JUAL 90H')}</span>
                    </div>
                    <div className="text-sm mt-2 text-slate-600">
                      {a >= 90 ? t('Sudah mencapai umur siap jual') : `${t('Siap jual dalam')} ${90 - a} ${t('hari')}`}
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="cy-stat">
                  <Lbl>{t('Hidup')}</Lbl>
                  <div className="cy-title text-2xl font-bold text-white mt-0.5">{alive(b)}</div>
                  <div className="text-xs text-slate-500">
                    {t('dari')} {b.count} {t('lahir')}
                  </div>
                </div>
                <div className="cy-stat">
                  <Lbl>{t('Mati')}</Lbl>
                  <div
                    className="cy-title text-2xl font-bold mt-0.5"
                    style={{ color: b.dead > 0 ? '#ff6b8b' : '#fff' }}
                  >
                    {b.dead || 0}
                  </div>
                  <div className="text-xs text-slate-500">{t('ekor')}</div>
                </div>
                <div className="cy-stat">
                  <Lbl>{t('Survival')}</Lbl>
                  <div className="cy-title text-2xl font-bold mt-0.5" style={{ color: svc }}>
                    {sv}%
                  </div>
                  <div className="h-1.5 rounded-full mt-1.5" style={{ background: 'rgba(255,255,255,.08)' }}>
                    <div
                      className="h-1.5 rounded-full"
                      style={{ width: sv + '%', background: svc, boxShadow: `0 0 8px ${svc}` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <MapPin size={15} style={{ color: '#ff2bd6' }} className="shrink-0" />
                  {b.tank || t('Lokasi belum diisi')}
                </div>
                <div className="cy-mono text-xs">
                  <span style={{ color: '#38bdf8' }}>♂</span> {b.sire || '-'} <span className="text-slate-400">×</span>{' '}
                  <span style={{ color: '#ff2bd6' }}>♀</span> {b.dam || '-'}
                </div>
                {b.sorted && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      [t('Jantan'), b.sorted.m],
                      [t('Betina'), b.sorted.f],
                      [t('Top'), b.sorted.top],
                      [t('Standard'), b.sorted.std],
                      [t('Culling'), b.sorted.cull],
                    ].map(([l, v]) => (
                      <span
                        key={l}
                        className="cy-mono text-[11px] rounded-md px-2 py-0.5 border"
                        style={{
                          color: '#2dffd0',
                          borderColor: 'rgba(45,255,208,.3)',
                          background: 'rgba(45,255,208,.08)',
                        }}
                      >
                        {l} {v}
                      </span>
                    ))}
                  </div>
                )}
                {b.note && <div className="italic text-slate-500">“{b.note}”</div>}
              </div>

              <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t">
                <button className="cy-btn pri font-semibold" onClick={() => openEdit(b)}>
                  <Pencil size={14} />
                  {t('Edit')}
                </button>
                <button className="cy-btn" onClick={() => mort(b)}>
                  <Skull size={14} />
                  {t('Mati')}
                </button>
                <button
                  className="cy-btn"
                  onClick={() => setSort({ id: b.id, v: b.sorted || { m: 0, f: 0, top: 0, std: 0, cull: 0 } })}
                >
                  <Scissors size={14} />
                  {t('Sortir')}
                </button>
                <button className="cy-btn" onClick={() => upd(b.id, { sold: !b.sold })}>
                  <Tag size={14} />
                  {b.sold ? t('Aktifkan') : t('Terjual')}
                </button>
                <button
                  className="cy-btn danger ml-auto"
                  onClick={() =>
                    confirm(`${t('Hapus batch')} ${b.code}?`) && setBatches(batches.filter((x) => x.id !== b.id))
                  }
                  aria-label={t('Hapus')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {!list.length && <p className="text-sm text-slate-500">{t('Tidak ada batch yang cocok.')}</p>}

      {form && (
        <Modal
          title={form.id ? `${t('Edit Batch')} ${form.code}` : t('Input Kelahiran Baru')}
          onClose={() => setForm(null)}
        >
          {F('code', t('Kode batch'))}
          <Field label={t('Jenis / strain')}>
            <input
              list="strain-list"
              className={inp}
              value={form.strain}
              onChange={(e) => setForm({ ...form, strain: e.target.value })}
              placeholder={t('Pilih dari katalog atau ketik baru')}
            />
            <datalist id="strain-list">
              {strains.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            {F('birth', t('Tanggal lahir'), 'date')}
            {F('count', t('Jumlah lahir (ekor)'), 'number', { min: 1 })}
            {form.id && F('dead', t('Jumlah mati (ekor)'), 'number', { min: 0 })}
            {F('sire', t('Indukan jantan'))}
            {F('dam', t('Indukan betina'))}
          </div>
          {F('tank', t('Lokasi (rak / tank)'))}
          {F('note', t('Catatan'))}
          {form.birth && (
            <p className="text-xs text-slate-500 mb-3">
              {t('Umur saat ini:')} <b>{ageText(form.birth)}</b>
            </p>
          )}
          <button className={btn + ' w-full justify-center'} onClick={save}>
            {form.id ? t('Simpan perubahan') : t('Simpan')}
          </button>
        </Modal>
      )}
      {sort && (
        <Modal title={t('Sortir Cepat')} onClose={() => setSort(null)}>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['m', t('Jantan')],
              ['f', t('Betina')],
              ['top', t('Top Grade')],
              ['std', t('Standard')],
              ['cull', t('Culling')],
            ].map(([k, l]) => (
              <Field key={k} label={l}>
                <input
                  type="number"
                  min="0"
                  className={inp}
                  value={sort.v[k]}
                  onChange={(e) => setSort({ ...sort, v: { ...sort.v, [k]: e.target.value } })}
                />
              </Field>
            ))}
          </div>
          <button className={btn + ' w-full justify-center'} onClick={saveSort}>
            {t('Simpan hasil sortir')}
          </button>
        </Modal>
      )}
    </div>
  );
}

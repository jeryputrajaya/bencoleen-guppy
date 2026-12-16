import { useState } from 'react';
import { Plus, Pencil, Trash2, ImagePlus, Crop } from 'lucide-react';
import { uid, rupiah, alive, status } from '../utils/storage';
import { Modal, Field, inp, btn, btn2, SearchBar } from './ui';
import PhotoEditor from './PhotoEditor';

const empty = { name: '', code: '', price: '', cost: '', desc: '', photo: '' };

export default function GuppyCatalog({ strains, setStrains, batches }) {
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [edit, setEdit] = useState(null);
  const stock = (n) =>
    batches.filter((b) => b.strain === n && status(b) !== 'Terjual/Habis').reduce((s, b) => s + alive(b), 0);
  const list = strains.filter((s) => (s.name + s.code).toLowerCase().includes(q.toLowerCase()));

  const pick = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setEdit({ src: URL.createObjectURL(file), blob: true });
  };
  const closeEdit = () => {
    if (edit?.blob) URL.revokeObjectURL(edit.src);
    setEdit(null);
  };
  const save = () => {
    if (!form.name.trim()) return alert('Nama strain wajib diisi');
    setStrains(form.id ? strains.map((s) => (s.id === form.id ? form : s)) : [...strains, { ...form, id: uid() }]);
    setForm(null);
  };
  const del = (s) => {
    if (confirm(`Hapus ${s.name}?`)) {
      setStrains(strains.filter((x) => x.id !== s.id));
      setDetail(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Katalog Guppy</h1>
        <button className={btn} onClick={() => setForm(empty)}>
          <Plus size={16} />
          Tambah
        </button>
      </div>
      <SearchBar value={q} onChange={setQ} placeholder="Cari strain / kode..." />
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {list.map((s) => (
          <div
            key={s.id}
            onClick={() => setDetail(s)}
            className="bg-white rounded-2xl shadow-sm overflow-hidden cursor-pointer group hover:shadow-md transition"
          >
            <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
              {s.photo ? (
                <img
                  src={s.photo}
                  alt={s.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
              ) : (
                <div className="w-full h-full grid place-items-center text-slate-400 text-xs">Belum ada foto</div>
              )}
              <span className="absolute top-2 left-2 bg-teal-600/90 text-white text-[11px] px-2 py-0.5 rounded-full">
                {s.code || 'Strain'}
              </span>
            </div>
            <div className="p-3">
              <div className="font-semibold text-sm truncate">{s.name}</div>
              <p className="text-xs text-slate-500 line-clamp-2 min-h-[2rem]">{s.desc}</p>
              <div className="text-xs mt-2 text-cyan-700 font-medium">Stok aktif: {stock(s.name)} ekor</div>
            </div>
          </div>
        ))}
      </div>
      {detail && (
        <Modal title={detail.name} onClose={() => setDetail(null)}>
          {detail.photo && <img src={detail.photo} className="w-full rounded-xl mb-3 max-h-80 object-cover" />}
          <p className="text-sm whitespace-pre-line">{detail.desc || '-'}</p>
          <p className="text-sm mt-2">
            Kode: <b>{detail.code || '-'}</b> · Harga/pasang: <b>{detail.price ? rupiah(detail.price) : '-'}</b>
          </p>
          <p className="text-sm">
            Stok aktif: <b>{stock(detail.name)} ekor</b>
          </p>
          <div className="flex gap-2 mt-4">
            <button
              className={btn}
              onClick={() => {
                setForm(detail);
                setDetail(null);
              }}
            >
              <Pencil size={14} />
              Edit
            </button>
            <button className={btn2 + ' text-red-600'} onClick={() => del(detail)}>
              <Trash2 size={14} />
              Hapus
            </button>
          </div>
        </Modal>
      )}
      {edit && (
        <PhotoEditor
          src={edit.src}
          onCancel={closeEdit}
          onDone={(out) => {
            setForm((f) => ({ ...f, photo: out }));
            closeEdit();
          }}
        />
      )}
      {form && (
        <Modal title={form.id ? 'Edit Strain' : 'Tambah Strain'} onClose={() => setForm(null)}>
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pick(e.dataTransfer.files[0]);
            }}
            className="block border-2 border-dashed border-cyan-300 rounded-xl p-3 text-center cursor-pointer mb-3 hover:bg-cyan-50"
          >
            {form.photo ? (
              <img src={form.photo} className="w-full max-h-52 object-cover rounded-lg" />
            ) : (
              <div className="py-6 text-sm text-slate-500">
                <ImagePlus className="mx-auto mb-1" />
                Tarik foto ke sini atau klik untuk pilih
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                pick(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </label>
          {form.photo && (
            <button type="button" className={btn2 + ' mb-3'} onClick={() => setEdit({ src: form.photo })}>
              <Crop size={14} />
              Atur ukuran dan posisi foto
            </button>
          )}
          <Field label="Nama Strain *">
            <input
              className={inp}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Albino Full Red (AFR)"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Kode Strain">
              <input className={inp} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </Field>
            <Field label="Harga Referensi / Pasang">
              <input
                type="number"
                className={inp}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </Field>
            <Field label="HPP / Pasang (modal, opsional)">
              <input
                type="number"
                className={inp}
                value={form.cost || ''}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Deskripsi & Detail">
            <textarea
              rows={4}
              className={inp}
              value={form.desc}
              onChange={(e) => setForm({ ...form, desc: e.target.value })}
              placeholder="Ciri fisik, genetik, warna ekor/dorsal, catatan perawatan"
            />
          </Field>
          <button className={btn + ' w-full justify-center'} onClick={save}>
            Simpan
          </button>
        </Modal>
      )}
    </div>
  );
}

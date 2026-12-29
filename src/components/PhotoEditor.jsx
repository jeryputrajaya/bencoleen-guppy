import { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize, Minimize, RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/index.jsx';

// Hasil akhir selalu 4:3 (sama seperti kartu katalog)
const FW = 800,
  FH = 600;
const BGS = [
  ['Hitam', '#000000'],
  ['Putih', '#ffffff'],
  ['Abu', '#334155'],
];

export default function PhotoEditor({ src, onDone, onCancel }) {
  const { t } = useLanguage();
  const [img, setImg] = useState(null);
  const [s, setS] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [bg, setBg] = useState('#000000');
  const [k, setK] = useState(0.5);
  const frame = useRef();
  const drag = useRef(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => {
      setImg(i);
      setS(Math.max(FW / i.width, FH / i.height));
    };
    i.onerror = () => {
      alert(t('Gagal membaca gambar'));
      onCancel();
    };
    i.src = src;
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = () => frame.current && setK(frame.current.clientWidth / FW);
    m();
    window.addEventListener('resize', m);
    return () => window.removeEventListener('resize', m);
  }, [img]);

  if (!img)
    return (
      <div className="fixed inset-0 z-[70] bg-black/80 grid place-items-center text-white text-sm">
        {t('Memuat foto...')}
      </div>
    );

  const sc = Math.max(FW / img.width, FH / img.height); // isi bingkai
  const sn = Math.min(FW / img.width, FH / img.height); // seluruh foto terlihat
  const sMin = sn,
    sMax = sc * 4;
  const clampPos = (p, v) => {
    const mx = (img.width * v + FW) / 2 - 60,
      my = (img.height * v + FH) / 2 - 60;
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
  };
  const zoomTo = (v) => {
    const nv = Math.max(sMin, Math.min(sMax, v));
    setS(nv);
    setPos((p) => clampPos(p, nv));
  };
  const fit = (v) => {
    setS(v);
    setPos({ x: 0, y: 0 });
  };

  const down = (e) => {
    drag.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (!drag.current) return;
    const dx = (e.clientX - drag.current.x) / k,
      dy = (e.clientY - drag.current.y) / k;
    drag.current = { x: e.clientX, y: e.clientY };
    setPos((p) => clampPos({ x: p.x + dx, y: p.y + dy }, s));
  };
  const up = () => {
    drag.current = null;
  };

  const done = () => {
    const c = document.createElement('canvas');
    c.width = FW;
    c.height = FH;
    const g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, FW, FH);
    g.drawImage(
      img,
      FW / 2 + pos.x - (img.width * s) / 2,
      FH / 2 + pos.y - (img.height * s) / 2,
      img.width * s,
      img.height * s,
    );
    let q = 0.85,
      out = c.toDataURL('image/webp', q);
    while (out.length * 0.75 > 200 * 1024 && q > 0.3) {
      q -= 0.1;
      out = c.toDataURL('image/webp', q);
    }
    onDone(out);
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4" onClick={onCancel}>
      <div
        className="bg-white rounded-2xl w-full max-w-xl max-h-[95vh] overflow-y-auto p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold mb-3">{t('Atur ukuran dan posisi foto')}</h3>
        <div
          ref={frame}
          className="relative w-full overflow-hidden rounded-xl cursor-move touch-none select-none"
          style={{ aspectRatio: '4 / 3', background: bg }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            style={{
              position: 'absolute',
              maxWidth: 'none',
              pointerEvents: 'none',
              userSelect: 'none',
              width: img.width * s * k,
              height: img.height * s * k,
              left: (FW / 2 + pos.x - (img.width * s) / 2) * k,
              top: (FH / 2 + pos.y - (img.height * s) / 2) * k,
            }}
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,.25) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.25) 1px, transparent 1px)',
              backgroundSize: '33.333% 33.333%',
            }}
          />
        </div>
        <p className="text-xs text-slate-500 mt-2">
          {t('Geser foto untuk mengatur posisi. Hasil akhir berbentuk 4:3, sama seperti kartu di katalog.')}
        </p>

        <div className="flex items-center gap-2 mt-3">
          <button type="button" onClick={() => zoomTo(s * 0.9)} aria-label={t('Perkecil')}>
            <ZoomOut size={18} />
          </button>
          <input
            type="range"
            className="flex-1"
            min={sMin}
            max={sMax}
            step={(sMax - sMin) / 300}
            value={s}
            onChange={(e) => zoomTo(+e.target.value)}
            aria-label={t('Ukuran foto')}
          />
          <button type="button" onClick={() => zoomTo(s * 1.1)} aria-label={t('Perbesar')}>
            <ZoomIn size={18} />
          </button>
          <span className="text-xs w-12 text-right text-slate-500">{Math.round((s / sc) * 100)}%</span>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <button
            type="button"
            className="rounded-xl border border-slate-200 hover:bg-slate-100 px-3 py-2 text-sm inline-flex items-center gap-1.5"
            onClick={() => fit(sc)}
          >
            <Maximize size={14} />
            {t('Isi bingkai')}
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-200 hover:bg-slate-100 px-3 py-2 text-sm inline-flex items-center gap-1.5"
            onClick={() => fit(sn)}
          >
            <Minimize size={14} />
            {t('Muat seluruh foto')}
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-200 hover:bg-slate-100 px-3 py-2 text-sm inline-flex items-center gap-1.5"
            onClick={() => fit(sc)}
          >
            <RotateCcw size={14} />
            {t('Reset')}
          </button>
        </div>
        <div className="flex items-center gap-2 mt-3 text-sm">
          <span className="text-slate-500">{t('Warna latar:')}</span>
          {BGS.map(([l, c]) => (
            <button
              key={c}
              type="button"
              onClick={() => setBg(c)}
              className={`px-3 py-1 rounded-lg border text-xs ${bg === c ? 'border-cyan-300 font-bold' : 'border-slate-200'}`}
            >
              <span
                className="inline-block w-3 h-3 rounded-full align-middle mr-1.5 border border-slate-400"
                style={{ background: c }}
              />
              {t(l)}
            </button>
          ))}
        </div>
        <div className="flex gap-2 mt-5">
          <button
            type="button"
            className="flex-1 rounded-xl border border-slate-200 hover:bg-slate-100 py-2.5 text-sm"
            onClick={onCancel}
          >
            {t('Batal')}
          </button>
          <button
            type="button"
            className="flex-1 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white py-2.5 text-sm font-medium"
            onClick={done}
          >
            {t('Terapkan')}
          </button>
        </div>
      </div>
    </div>
  );
}

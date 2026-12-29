import { useEffect, useRef } from 'react';
import { useLanguage } from '../i18n/index.jsx';

const LOGO = import.meta.env.BASE_URL + 'logo.png';

// Koin logo 3D. Berputar pelan sendiri; geser dengan mouse/jari untuk memutar 360°
// (ada momentum, lalu kembali berputar pelan). Geser ke atas/bawah untuk memiringkan.
export default function Coin3D({ size = 260, thickness = 16 }) {
  const { t } = useLanguage();
  const coin = useRef();
  const shadow = useRef();
  const st = useRef({ ang: 0, vel: 0, rx: -10, drag: false, x: 0, y: 0, t: 0 });

  useEffect(() => {
    const auto = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.55;
    const s = st.current;
    s.vel = auto;
    let raf;
    const tick = () => {
      if (!s.drag) {
        s.ang += s.vel;
        s.vel += (auto - s.vel) * 0.03;
        s.rx += (-10 - s.rx) * 0.06;
      }
      if (coin.current) coin.current.style.transform = `rotateX(${s.rx}deg) rotateY(${s.ang}deg)`;
      if (shadow.current)
        shadow.current.style.transform = `scaleX(${0.25 + 0.75 * Math.abs(Math.cos((s.ang * Math.PI) / 180))})`;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  const down = (e) => {
    const s = st.current;
    s.drag = true;
    s.x = e.clientX;
    s.y = e.clientY;
    s.t = performance.now();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    const s = st.current;
    if (!s.drag) return;
    const dx = e.clientX - s.x,
      dy = e.clientY - s.y;
    s.x = e.clientX;
    s.y = e.clientY;
    s.t = performance.now();
    s.ang += dx * 0.9;
    s.vel = Math.max(-40, Math.min(40, dx * 0.9));
    s.rx = Math.max(-40, Math.min(40, s.rx - dy * 0.5));
  };
  const up = () => {
    const s = st.current;
    s.drag = false;
    if (performance.now() - s.t > 80) s.vel = 0.55; // berhenti dulu sebelum dilepas: tanpa momentum
  };

  const layers = Array.from({ length: thickness }, (_, i) => i - thickness / 2 + 0.5);
  return (
    <div className="flex flex-col items-center">
      <div
        className="relative cursor-grab active:cursor-grabbing"
        style={{ width: size, height: size, touchAction: 'pan-y' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDragStart={(e) => e.preventDefault()}
      >
        <div className="coin-glow" />
        <div className="coin-scene w-full h-full">
          <div className="coin" ref={coin}>
            <div className="coin-face" style={{ transform: `translateZ(${thickness / 2}px)` }}>
              <img src={LOGO} alt="BENCOLEEN GUPPY" draggable={false} />
            </div>
            {layers.map((z) => (
              <div key={z} className="coin-edge" style={{ transform: `translateZ(${z}px)` }} />
            ))}
            <div className="coin-face" style={{ transform: `rotateY(180deg) translateZ(${thickness / 2}px)` }}>
              <img src={LOGO} alt="" draggable={false} />
            </div>
          </div>
        </div>
        <div className="coin-shadow" ref={shadow} />
      </div>
      <p className="mt-9 text-xs text-slate-400">{t('Geser koin untuk memutarnya')}</p>
    </div>
  );
}

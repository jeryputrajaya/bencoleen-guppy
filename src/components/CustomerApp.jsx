import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  LogOut,
  ShoppingCart,
  Heart,
  Search,
  X,
  Plus,
  Minus,
  Trash2,
  ArrowDown,
  User,
  Share2,
  ZoomIn,
  ChevronDown,
} from 'lucide-react';
import { uid, today, rupiah, alive, status, useStore } from '../utils/storage';
import Coin3D from './Coin3D';
import TiltCard from './TiltCard';
import Checkout from './Checkout';
import PayPanel from './PayPanel';
import Invoice from './Invoice';
import CustomerOrderCard from './CustomerOrderCard';
import { normalizeOrder, invoiceNo, shopWa } from '../utils/orders';
import { useLanguage, LanguageToggle } from '../i18n/index.jsx';
import { isSupabaseConfigured, createOrder, recordPaymentProof, validateStock, orderToApp } from '../lib/db';

const LOGO = import.meta.env.BASE_URL + 'logo.png';
const SIZES = [
  ['Kecil', 0.9],
  ['Normal', 1],
  ['Besar', 1.15],
];
const field =
  'w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-300/60';

const Overlay = ({ onClose, children, side }) => (
  <div
    className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex ${side ? 'justify-end' : 'items-center justify-center p-4'}`}
    onClick={onClose}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className={`shop-panel text-slate-100 ${side ? 'sheet-in w-full max-w-md h-full flex flex-col' : 'pop-in w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl'}`}
    >
      {children}
    </div>
  </div>
);
const Qty = ({ value, set }) => {
  const { t } = useLanguage();
  return (
    <div className="inline-flex items-center rounded-xl border border-white/15">
      <button className="p-2" onClick={() => set(value - 1)} aria-label={t('Kurangi')}>
        <Minus size={14} />
      </button>
      <span className="w-8 text-center text-sm font-semibold">{value}</span>
      <button className="p-2" onClick={() => set(value + 1)} aria-label={t('Tambah')}>
        <Plus size={14} />
      </button>
    </div>
  );
};
const FAQ = ({ q, children }) => (
  <details className="shop-panel rounded-xl group">
    <summary className="flex items-center justify-between cursor-pointer p-4 font-semibold list-none">
      {q}
      <ChevronDown size={18} className="text-slate-400 group-open:rotate-180 transition" />
    </summary>
    <div className="px-4 pb-4 text-sm text-slate-300 leading-relaxed">{children}</div>
  </details>
);

const TABS = ['toko', 'pesanan', 'panduan'];

export default function CustomerApp({ session, strains, batches, orders, setOrders, settings, onLogout }) {
  const { t } = useLanguage();
  // Tab diambil dari alamat: /toko, /toko/pesanan, /toko/panduan
  const { tab: tabParam } = useParams();
  const navigate = useNavigate();
  const tab = tabParam || 'toko';
  const setTab = (k) => navigate(k === 'toko' ? '/toko' : '/toko/' + k);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('default');
  const [fav, setFav] = useStore('bg_fav_' + session.id, []);
  const [cart, setCart] = useStore('bg_cart_' + session.id, []);
  const [profile, setProfile] = useStore('bg_profile_' + session.id, { phone: '', address: '' });
  const [scale, setScale] = useStore('bg_fontscale', 1);
  const [detail, setDetail] = useState(null);
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [profOpen, setProfOpen] = useState(false);
  const [note, setNote] = useState('');
  const [coOpen, setCoOpen] = useState(false);
  const [payId, setPayId] = useState(null);
  const [inv, setInv] = useState(null);
  const [toast, setToast] = useState('');

  // Ukuran huruf (hanya untuk halaman toko) + tombol Esc menutup jendela
  useEffect(() => {
    document.documentElement.style.fontSize = 16 * scale + 'px';
    return () => {
      document.documentElement.style.fontSize = '';
    };
  }, [scale]);
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') {
        setZoom(null);
        setDetail(null);
        setCartOpen(false);
        setProfOpen(false);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const stock = (n) =>
    batches.filter((b) => b.strain === n && status(b) === 'Siap Jual').reduce((s, b) => s + alive(b), 0);
  const price = (s) => +s.price || 0;
  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(''), 1800);
  };
  const toggleFav = (id) => setFav(fav.includes(id) ? fav.filter((x) => x !== id) : [...fav, id]);
  const addCart = (s, n = 1) => {
    setCart(
      cart.some((c) => c.id === s.id)
        ? cart.map((c) => (c.id === s.id ? { ...c, qty: c.qty + n } : c))
        : [...cart, { id: s.id, qty: n }],
    );
    flash(`${s.name} ${t('masuk keranjang')}`);
  };
  const setCartQty = (id, n) =>
    setCart(n <= 0 ? cart.filter((c) => c.id !== id) : cart.map((c) => (c.id === id ? { ...c, qty: n } : c)));
  const share = async (s) => {
    const text = `${s.name}${price(s) ? ' - ' + rupiah(price(s)) + '/' + t('pasang') : ''} ${t('di BENCOLEEN GUPPY')}`;
    try {
      if (navigator.share) await navigator.share({ title: s.name, text, url: location.href });
      else {
        await navigator.clipboard.writeText(text + ' ' + location.href);
        flash(t('Tautan disalin'));
      }
    } catch {
      /* dibatalkan */
    }
  };

  const items = cart.map((c) => ({ ...c, s: strains.find((x) => x.id === c.id) })).filter((c) => c.s);
  const total = items.reduce((t, c) => t + price(c.s) * c.qty, 0);
  const count = items.reduce((t, c) => t + c.qty, 0);
  const mine = orders.filter((o) => o.customerId === session.id).sort((a, b) => b.date.localeCompare(a.date));

  let list = strains.filter((s) => (s.name + (s.code || '')).toLowerCase().includes(q.toLowerCase()));
  if (filter === 'ready') list = list.filter((s) => stock(s.name) > 0);
  if (filter === 'fav') list = list.filter((s) => fav.includes(s.id));
  if (sort === 'low') list = [...list].sort((a, b) => price(a) - price(b));
  if (sort === 'high') list = [...list].sort((a, b) => price(b) - price(a));
  if (sort === 'stock') list = [...list].sort((a, b) => stock(b.name) - stock(a.name));

  const placeOrder = async (d) => {
    // Stock guard mirrors the server-side decrement in create_order:
    // never sell more ready fish than the batches actually hold.
    const oversold = validateStock(
      items.map((c) => ({ strain: c.s.name, qty: c.qty })),
      batches,
    );
    if (oversold.length) return flash(t('Stok tidak cukup untuk pesanan ini'));
    if (isSupabaseConfigured) {
      const { data, error } = await createOrder({
        customer: { name: session.name, phone: d.phone, address: d.ship?.pickup ? '' : d.address },
        shipping: { name: d.ship?.name || '-', feeIdr: d.fee },
        items: items.map((c) => ({ productId: c.s.id, quantity: c.qty })),
        discountIdr: d.discount,
        coupon: d.coupon,
        paymentMethod: d.pay,
        paymentStatus: d.pay === 'cod' ? 'COD' : 'Belum bayar',
        note: d.note,
      });
      if (error)
        return flash(
          t(
            error.message?.includes('insufficient stock')
              ? 'Stok tidak cukup untuk pesanan ini'
              : 'Pesanan gagal dibuat, coba lagi',
          ),
        );
      const o = { ...orderToApp(data), customerId: session.id, payMethod: { type: d.pay, label: d.payLabel } };
      setOrders([...orders, o]);
      setProfile({ phone: d.phone, address: d.address || profile.address });
      setCart([]);
      setNote('');
      setCoOpen(false);
      setPayId(o.id);
      return;
    }
    const o = {
      id: uid(),
      no: invoiceNo(),
      customerId: session.id,
      customerName: session.name,
      phone: d.phone,
      address: d.ship?.pickup ? '' : d.address,
      items: items.map((c) => ({ strain: c.s.name, qty: c.qty, price: price(c.s), cost: +c.s.cost || 0 })),
      subtotal: d.subtotal,
      discount: d.discount,
      coupon: d.coupon,
      shipping: { name: d.ship?.name || '-', fee: d.fee },
      total: d.total,
      payMethod: { type: d.pay, label: d.payLabel },
      payStatus: d.pay === 'cod' ? 'COD' : 'Belum bayar',
      proof: null,
      status: 'Baru',
      courier: '',
      resi: '',
      note: d.note,
      date: today(),
      history: [{ t: new Date().toLocaleString('id-ID'), msg: 'Pesanan dibuat' }],
    };
    setOrders([...orders, o]);
    setProfile({ phone: d.phone, address: d.address || profile.address });
    setCart([]);
    setNote('');
    setCoOpen(false);
    setPayId(o.id);
  };
  const setProof = (id, proof) => {
    const target = orders.find((o) => o.id === id);
    if (target) recordPaymentProof(id, proof, target.total, target.payMethod?.type);
    setOrders(
      orders.map((o) =>
        o.id === id
          ? {
              ...normalizeOrder(o),
              proof,
              payStatus: 'Menunggu verifikasi',
              history: [
                ...(normalizeOrder(o).history || []),
                { t: new Date().toLocaleString('id-ID'), msg: 'Bukti pembayaran diunggah' },
              ],
            }
          : o,
      ),
    );
  };
  const reorder = (o) => {
    const added = o.items.filter((i) => strains.find((x) => x.name === i.strain));
    if (!added.length) return flash(t('Strain pada pesanan ini sudah tidak ada di katalog'));
    let next = cart;
    added.forEach((i) => {
      const st = strains.find((x) => x.name === i.strain);
      next = next.some((c) => c.id === st.id)
        ? next.map((c) => (c.id === st.id ? { ...c, qty: c.qty + i.qty } : c))
        : [...next, { id: st.id, qty: i.qty }];
    });
    setCart(next);
    setCartOpen(true);
  };
  const payOrder = payId ? orders.map(normalizeOrder).find((o) => o.id === payId) : null;

  const chip = (k, label) => (
    <button
      key={k}
      onClick={() => setFilter(k)}
      className={`px-4 py-2 rounded-full text-sm font-semibold ${filter === k ? 'gold-btn' : 'shop-glass text-slate-200'}`}
    >
      {label}
    </button>
  );

  if (!TABS.includes(tab)) return <Navigate to="/toko" replace />;

  return (
    <div className="shop min-h-screen pb-16">
      <header
        className="sticky top-0 z-40 shop-glass border-x-0 border-t-0"
        style={{ background: 'rgba(7,19,31,.85)' }}
      >
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <img src={LOGO} alt={t('Logo')} className="w-10 h-10 rounded-full ring-2 ring-amber-300/50" />
          <div className="font-brand font-bold gold-text tracking-wide hidden lg:block">Bencoleen Guppy</div>
          <nav className="flex gap-1">
            {[
              ['toko', t('Toko')],
              ['pesanan', `${t('Pesanan')} (${mine.length})`],
              ['panduan', t('Panduan')],
            ].map(([k, l]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${tab === k ? 'bg-white/10 text-white' : 'text-slate-400'}`}
              >
                {l}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LanguageToggle />
            <button
              onClick={() => setProfOpen(true)}
              className="p-2.5 rounded-xl shop-glass"
              aria-label={t('Profil dan tampilan')}
            >
              <User size={18} />
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="relative p-2.5 rounded-xl shop-glass"
              aria-label={t('Keranjang')}
            >
              <ShoppingCart size={18} />
              {count > 0 && (
                <span className="absolute -top-1.5 -right-1.5 gold-btn text-[10px] rounded-full min-w-[18px] h-[18px] grid place-items-center">
                  {count}
                </span>
              )}
            </button>
            <button onClick={onLogout} className="p-2.5 rounded-xl shop-glass text-slate-300" aria-label={t('Keluar')}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      {tab === 'toko' && (
        <>
          <section className="max-w-6xl mx-auto px-4 pt-10 pb-6 grid md:grid-cols-2 gap-8 items-center">
            <div>
              <p className="text-slate-300">
                {t('Halo')}, {session.name}
              </p>
              <h1 className="font-display font-bold text-4xl md:text-5xl leading-[1.15] mt-2">
                {t('Guppy pilihan dari Bengkulu, langsung dari kolam kami.')}
              </h1>
              <p className="mt-5 text-slate-300 max-w-md text-[1.05rem]">
                {t(
                  'Setiap strain dirawat, disortir, dan dipasangkan sendiri. Pilih yang Anda suka, pesan per pasang, dan kami kabari lewat WhatsApp.',
                )}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#koleksi" className="gold-btn rounded-xl px-5 py-3 text-sm inline-flex items-center gap-2">
                  <ArrowDown size={16} />
                  {t('Lihat koleksi')}
                </a>
                <button
                  onClick={() => setCartOpen(true)}
                  className="ghost-btn rounded-xl px-5 py-3 text-sm font-semibold"
                >
                  {t('Keranjang')} ({count})
                </button>
              </div>
              <div className="mt-8 flex gap-8">
                <div>
                  <div className="font-display text-3xl font-bold gold-text">{strains.length}</div>
                  <div className="text-sm text-slate-400">{t('strain tersedia')}</div>
                </div>
                <div>
                  <div className="font-display text-3xl font-bold gold-text">
                    {strains.reduce((t, s) => t + stock(s.name), 0)}
                  </div>
                  <div className="text-sm text-slate-400">{t('ikan siap jual')}</div>
                </div>
              </div>
            </div>
            <div className="grid place-items-center py-6">
              <Coin3D size={window.innerWidth < 640 ? 220 : 300} />
            </div>
          </section>

          <section id="koleksi" className="max-w-6xl mx-auto px-4 pt-6 scroll-mt-20">
            <div className="flex flex-col md:flex-row gap-3 mb-5">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3 top-3.5 text-slate-400" />
                <input
                  className={field + ' !pl-9'}
                  placeholder={t('Cari strain atau kode')}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <select
                className={field + ' md:!w-56'}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label={t('Urutkan')}
              >
                <option value="default" className="text-black">
                  {t('Urutan awal')}
                </option>
                <option value="stock" className="text-black">
                  {t('Stok terbanyak')}
                </option>
                <option value="low" className="text-black">
                  {t('Harga terendah')}
                </option>
                <option value="high" className="text-black">
                  {t('Harga tertinggi')}
                </option>
              </select>
            </div>
            <div className="flex gap-2 mb-6 flex-wrap">
              {chip('all', t('Semua'))}
              {chip('ready', t('Siap jual'))}
              {chip('fav', `${t('Favorit')} (${fav.length})`)}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {list.map((s) => {
                const st = stock(s.name);
                return (
                  <TiltCard key={s.id}>
                    <div className="shop-panel rounded-2xl overflow-hidden h-full flex flex-col">
                      <div
                        className="relative aspect-[4/3] bg-slate-800 cursor-pointer overflow-hidden"
                        onClick={() => {
                          setDetail(s);
                          setQty(1);
                        }}
                      >
                        {s.photo && <img src={s.photo} alt={s.name} className="w-full h-full object-cover" />}
                        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0c1f30] to-transparent" />
                        <span
                          className="absolute top-3 left-3 gold-btn text-[11px] px-2.5 py-1 rounded-full"
                          style={{ transform: 'translateZ(30px)' }}
                        >
                          {s.code || t('Strain')}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFav(s.id);
                          }}
                          className="absolute top-3 right-3 p-2 rounded-full bg-black/40 backdrop-blur"
                          style={{ transform: 'translateZ(30px)' }}
                          aria-label={t('Favorit')}
                        >
                          <Heart
                            size={16}
                            className={fav.includes(s.id) ? 'fill-rose-500 text-rose-500' : 'text-white'}
                          />
                        </button>
                      </div>
                      <div className="p-4 flex-1 flex flex-col">
                        <h3 className="font-display font-bold text-lg leading-snug">{s.name}</h3>
                        <p className="text-sm text-slate-400 line-clamp-2 mt-1 min-h-[2.6rem]">{s.desc}</p>
                        <div className="mt-3 flex items-end justify-between gap-2">
                          <div>
                            <div className="font-extrabold gold-text text-lg tabular-nums">
                              {price(s) ? rupiah(price(s)) : t('Tanya harga')}
                            </div>
                            <div className="text-xs text-slate-400">{t('per pasang')}</div>
                          </div>
                          <span
                            className={`text-xs px-2 py-1 rounded-full ${st ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}
                          >
                            {st ? `${st} ${t('ekor siap')}` : t('Inden')}
                          </span>
                        </div>
                        <div className="mt-4 flex gap-2">
                          <button
                            onClick={() => {
                              setDetail(s);
                              setQty(1);
                            }}
                            className="ghost-btn rounded-xl py-2 flex-1 text-sm font-semibold"
                          >
                            {t('Detail')}
                          </button>
                          <button
                            onClick={() => addCart(s)}
                            className="gold-btn rounded-xl py-2 flex-1 text-sm inline-flex items-center justify-center gap-1"
                          >
                            <Plus size={14} />
                            {t('Keranjang')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </TiltCard>
                );
              })}
            </div>
            {!list.length && (
              <p className="text-slate-400 text-sm py-10 text-center">
                {t('Tidak ada strain yang cocok. Coba kata kunci lain atau pilih filter Semua.')}
              </p>
            )}
          </section>
        </>
      )}

      {tab === 'pesanan' && (
        <section className="max-w-3xl mx-auto px-4 pt-8 space-y-3">
          <h2 className="font-display text-3xl font-bold mb-4">{t('Pesanan saya')}</h2>
          {mine.map((o) => (
            <CustomerOrderCard
              key={o.id}
              order={o}
              onPay={() => setPayId(o.id)}
              onInvoice={() => setInv(o)}
              onReorder={() => reorder(normalizeOrder(o))}
            />
          ))}
          {!mine.length && (
            <p className="text-slate-400 text-sm">
              {t('Belum ada pesanan. Pilih strain di tab Toko lalu tambahkan ke keranjang.')}
            </p>
          )}
        </section>
      )}

      {tab === 'panduan' && (
        <section className="max-w-3xl mx-auto px-4 pt-8 space-y-3">
          <h2 className="font-display text-3xl font-bold mb-4">{t('Panduan untuk Anda')}</h2>
          <FAQ q={t('Bagaimana cara memesan?')}>
            <ol className="list-decimal pl-5 space-y-1">
              <li>{t('Pilih strain dan jumlah pasang, lalu masukkan ke keranjang.')}</li>
              <li>{t('Lengkapi nomor HP dan alamat di Profil, lalu tekan Kirim pesanan.')}</li>
              <li>
                {t('Kirim ringkasan pesanan lewat WhatsApp. Penjual mengonfirmasi stok, ongkos kirim, dan pembayaran.')}
              </li>
              <li>{t('Pantau statusnya di tab Pesanan.')}</li>
            </ol>
          </FAQ>
          <FAQ q={t('Apa arti Siap jual dan Inden?')}>
            <b>{t('Siap jual')}</b> {t('berarti ikan sudah cukup umur dan bisa dikirim.')} <b>{t('Inden')}</b>{' '}
            {t('berarti stok belum siap; Anda tetap bisa memesan lebih dulu dan penjual mengabari saat ikan siap.')}
          </FAQ>
          <FAQ q={t('Apa yang harus dilakukan saat ikan tiba?')}>
            {t(
              'Tips umum: apungkan kantong tertutup di akuarium selama 15 sampai 20 menit, tambahkan sedikit air akuarium ke kantong secara bertahap, lalu pindahkan ikan dengan jaring tanpa menuang air kantong. Redupkan lampu dan tunda pemberian pakan beberapa jam pertama.',
            )}
          </FAQ>
          <FAQ q={t('Bagaimana menghubungi penjual?')}>
            <a
              className="gold-text underline"
              target="_blank"
              rel="noreferrer"
              href={`https://wa.me/${shopWa(settings)}`}
            >
              {t('Chat WhatsApp penjual')}
            </a>{' '}
            {t('untuk menanyakan stok, foto tambahan, atau pengiriman.')}
          </FAQ>
        </section>
      )}

      <footer className="text-center text-sm text-slate-500 mt-14">Bencoleen Guppy, Bengkulu</footer>

      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <div className="relative">
            {detail.photo && (
              <img
                src={detail.photo}
                alt={detail.name}
                onClick={() => setZoom(detail.photo)}
                className="w-full max-h-80 object-cover rounded-t-2xl cursor-zoom-in"
              />
            )}
            <button
              onClick={() => setZoom(detail.photo)}
              className="absolute bottom-3 right-3 p-2 rounded-full bg-black/50"
              aria-label={t('Perbesar foto')}
            >
              <ZoomIn size={18} />
            </button>
            <button
              onClick={() => setDetail(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/50"
              aria-label={t('Tutup')}
            >
              <X size={18} />
            </button>
          </div>
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-2xl font-bold">{detail.name}</h3>
              <div className="flex gap-2">
                <button onClick={() => share(detail)} className="p-2 rounded-xl shop-glass" aria-label={t('Bagikan')}>
                  <Share2 size={16} />
                </button>
                <button
                  onClick={() => toggleFav(detail.id)}
                  className="p-2 rounded-xl shop-glass"
                  aria-label={t('Favorit')}
                >
                  <Heart size={16} className={fav.includes(detail.id) ? 'fill-rose-500 text-rose-500' : ''} />
                </button>
              </div>
            </div>
            <p className="text-slate-300 mt-2 whitespace-pre-line leading-relaxed">
              {detail.desc || t('Belum ada deskripsi.')}
            </p>
            <div className="mt-4 flex items-center justify-between">
              <div className="text-xl font-extrabold gold-text">
                {price(detail) ? rupiah(price(detail)) + ' / ' + t('pasang') : t('Tanya harga')}
              </div>
              <span className="text-sm text-slate-400">
                {stock(detail.name) ? `${stock(detail.name)} ${t('ekor siap jual')}` : t('Stok inden')}
              </span>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Qty value={qty} set={(n) => setQty(Math.max(1, n))} />
              <button
                onClick={() => {
                  addCart(detail, qty);
                  setDetail(null);
                }}
                className="ghost-btn rounded-xl px-4 py-2.5 text-sm font-semibold flex-1"
              >
                {t('Tambah ke keranjang')}
              </button>
              <button
                onClick={() => {
                  addCart(detail, qty);
                  setDetail(null);
                  setCartOpen(true);
                }}
                className="gold-btn rounded-xl px-4 py-2.5 text-sm flex-1"
              >
                {t('Pesan sekarang')}
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {zoom && (
        <div
          className="fixed inset-0 z-[70] bg-black/90 grid place-items-center p-4 cursor-zoom-out"
          onClick={() => setZoom(null)}
        >
          <img src={zoom} alt="" className="max-w-full max-h-full object-contain rounded-xl" />
        </div>
      )}

      {cartOpen && (
        <Overlay side onClose={() => setCartOpen(false)}>
          <div className="flex items-center justify-between p-4 border-b border-white/10">
            <h3 className="font-display text-xl font-bold">
              {t('Keranjang')} ({count})
            </h3>
            <button onClick={() => setCartOpen(false)} aria-label={t('Tutup')}>
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {items.map((c) => (
              <div key={c.id} className="flex gap-3 shop-glass rounded-xl p-3">
                {c.s.photo && <img src={c.s.photo} alt="" className="w-16 h-16 rounded-lg object-cover" />}
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm truncate">{c.s.name}</div>
                  <div className="text-sm gold-text font-bold">{rupiah(price(c.s) * c.qty)}</div>
                  <div className="mt-2">
                    <Qty value={c.qty} set={(n) => setCartQty(c.id, n)} />
                  </div>
                </div>
                <button onClick={() => setCartQty(c.id, 0)} className="text-slate-400 h-fit" aria-label={t('Hapus')}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {!items.length && (
              <p className="text-sm text-slate-400 text-center mt-10">
                {t('Keranjang masih kosong. Tambahkan strain dari tab Toko.')}
              </p>
            )}
          </div>
          {!!items.length && (
            <div className="p-4 border-t border-white/10 space-y-3">
              {(!profile.phone || !profile.address) && (
                <button
                  onClick={() => setProfOpen(true)}
                  className="w-full text-left text-sm rounded-xl bg-amber-500/10 text-amber-200 p-3"
                >
                  {t('Lengkapi nomor HP dan alamat di Profil agar pesanan lebih cepat diproses. Ketuk untuk mengisi.')}
                </button>
              )}
              <textarea
                rows={2}
                className={field}
                placeholder={t('Catatan untuk penjual (opsional)')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div className="flex justify-between">
                <span className="text-slate-300">{t('Perkiraan total')}</span>
                <b className="gold-text text-lg">{rupiah(total)}</b>
              </div>
              <button
                onClick={() => {
                  setCartOpen(false);
                  setCoOpen(true);
                }}
                className="gold-btn rounded-xl py-3 w-full text-sm"
              >
                {t('Lanjut ke pembayaran')}
              </button>
            </div>
          )}
        </Overlay>
      )}

      {profOpen && (
        <Overlay onClose={() => setProfOpen(false)}>
          <div className="flex items-center justify-between p-4 border-b border-white/10">
            <h3 className="font-display text-xl font-bold">{t('Profil dan tampilan')}</h3>
            <button onClick={() => setProfOpen(false)} aria-label={t('Tutup')}>
              <X size={20} />
            </button>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <label className="text-sm text-slate-300">{t('Nama')}</label>
              <input className={field + ' mt-1 opacity-70'} value={session.name} readOnly />
            </div>
            <div>
              <label className="text-sm text-slate-300">{t('Nomor HP / WhatsApp')}</label>
              <input
                type="tel"
                className={field + ' mt-1'}
                placeholder="08xxxxxxxxxx"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm text-slate-300">{t('Alamat pengiriman')}</label>
              <textarea
                rows={3}
                className={field + ' mt-1'}
                placeholder={t('Jalan, kota, kode pos')}
                value={profile.address}
                onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              />
            </div>
            <div>
              <div className="text-sm text-slate-300 mb-2">{t('Ukuran huruf')}</div>
              <div className="flex gap-2">
                {SIZES.map(([l, v]) => (
                  <button
                    key={l}
                    onClick={() => setScale(v)}
                    className={`flex-1 rounded-xl py-2 text-sm font-semibold ${scale === v ? 'gold-btn' : 'shop-glass'}`}
                  >
                    {t(l)}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                setProfOpen(false);
                flash(t('Profil disimpan'));
              }}
              className="gold-btn rounded-xl py-3 w-full text-sm"
            >
              {t('Simpan')}
            </button>
          </div>
        </Overlay>
      )}

      {coOpen && (
        <Checkout
          items={items}
          settings={settings}
          profile={profile}
          note={note}
          onClose={() => setCoOpen(false)}
          onPlace={placeOrder}
        />
      )}
      {payOrder && (
        <PayPanel
          order={payOrder}
          settings={settings}
          wa={shopWa(settings)}
          onProof={(p) => setProof(payOrder.id, p)}
          onClose={() => setPayId(null)}
        />
      )}
      {inv && <Invoice order={inv} settings={settings} onClose={() => setInv(null)} />}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] pop-in gold-btn rounded-full px-5 py-2.5 text-sm shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

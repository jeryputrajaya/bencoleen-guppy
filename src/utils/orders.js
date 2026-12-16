import { WA_NUMBER } from '../config';
import { today } from './storage';

export const ORDER_STEPS = ['Baru', 'Diproses', 'Dikemas', 'Dikirim', 'Selesai'];
export const PAY_BADGE = {
  'Belum bayar': 'bg-slate-200 text-slate-700',
  'Menunggu verifikasi': 'bg-amber-100 text-amber-700',
  Lunas: 'bg-green-100 text-green-700',
  COD: 'bg-blue-100 text-blue-700',
  Gagal: 'bg-red-100 text-red-700',
};
export const STATUS_BADGE = {
  Baru: 'bg-blue-100 text-blue-700',
  Diproses: 'bg-yellow-100 text-yellow-700',
  Dikemas: 'bg-orange-100 text-orange-700',
  Dikirim: 'bg-cyan-100 text-cyan-700',
  Selesai: 'bg-green-100 text-green-700',
  Batal: 'bg-slate-200 text-slate-600',
};

export const defaultSettings = () => ({
  shopName: 'BENCOLEEN GUPPY',
  wa: '',
  address: 'Bengkulu',
  banks: [{ id: 'b1', name: 'BCA', number: '0000000000', holder: 'Bencoleen Guppy' }],
  qris: '',
  ewallets: [],
  cod: true,
  shipping: [
    { id: 's1', name: 'Ambil di tempat', fee: 0, pickup: true },
    { id: 's2', name: 'Kurir lokal Bengkulu', fee: 15000, pickup: false },
    { id: 's3', name: 'Ekspedisi (ongkir dikonfirmasi via WhatsApp)', fee: 0, pickup: false },
  ],
  coupons: [],
  footer: 'Terima kasih telah berbelanja di Bencoleen Guppy.',
});

export const waNumber = (p) =>
  String(p || '')
    .replace(/\D/g, '')
    .replace(/^0/, '62');
export const shopWa = (s) => (s?.wa ? waNumber(s.wa) : WA_NUMBER);
export const invoiceNo = () =>
  'INV-' + today().slice(2).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();

// Pesanan lama (satu strain) diubah ke format baru agar tetap tampil
export const normalizeOrder = (o) =>
  o.items
    ? o
    : {
        ...o,
        no: o.no || 'LAMA-' + o.id.slice(0, 4).toUpperCase(),
        items: [{ strain: o.strain, qty: o.qty, price: 0, cost: 0 }],
        subtotal: 0,
        discount: 0,
        shipping: { name: '-', fee: 0 },
        total: 0,
        payStatus: o.status === 'Selesai' ? 'Lunas' : 'Belum bayar',
        payMethod: null,
        history: [],
      };
export const itemsText = (o) => o.items.map((i) => `${i.strain} x${i.qty}`).join(', ');

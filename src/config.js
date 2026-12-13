// Nomor WhatsApp cadangan bila "Nomor WhatsApp toko" di Pengaturan belum diisi (kosong = tidak ada).
export const WA_NUMBER = '';

// Mode demo aktif saat dijalankan dengan `npm run dev:demo` atau `npm run build:demo`.
// Di mode demo: data contoh terisi, ada tombol reset, dan akun demo tersedia.
export const DEMO_MODE = import.meta.env.MODE === 'demo';
export const DEMO_ADMIN_PASS = 'demo1234';
export const DEMO_CUSTOMER = { username: 'demo', pass: 'demo1234' };

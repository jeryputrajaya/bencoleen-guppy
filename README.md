# BENCOLEEN GUPPY

[![CI](https://github.com/jeryputrajaya/bencoleen-guppy/actions/workflows/ci.yml/badge.svg)](https://github.com/jeryputrajaya/bencoleen-guppy/actions/workflows/ci.yml)

> **EN:** A web app for a real small business (a guppy breeder in Bengkulu, Indonesia): storefront for customers plus a full admin panel for batches, orders, payments and bookkeeping. Built with React, Vite and Tailwind. Currently front-end only (data in `localStorage`); a Supabase backend is the next milestone.

Aplikasi web untuk **usaha pribadi budidaya guppy BENCOLEEN GUPPY (Bengkulu)**. Terdiri dari toko untuk customer dan panel admin untuk mengelola katalog, batch kelahiran, pesanan, pembayaran, dan keuangan.

**Demo online:** https://jeryputrajaya.github.io/bencoleen-guppy/
Gunakan tombol **"Coba sebagai Penjual"** atau **"Coba sebagai Customer"** di halaman login.

![Toko customer](docs/screenshots/toko.png)
![Batch](docs/screenshots/batch.png)
![Keuangan](docs/screenshots/keuangan.png)

## Fitur

**Toko (customer)**

- Katalog strain dengan kartu 3D, favorit, pencarian, filter dan urutan harga
- Keranjang, checkout (ongkir, kupon, metode pembayaran), instruksi bayar dan unggah bukti
- Status pesanan, invoice yang bisa dicetak, "pesan lagi", panduan, pilihan ukuran huruf
- Logo 3D interaktif (bisa diputar dengan drag) tanpa library 3D

**Panel admin (penjual)**

- Katalog strain dengan editor foto (potong, zoom, geser, kompres otomatis lewat Canvas)
- Batch kelahiran: umur rinci ("2 minggu 3 hari"), survival rate, sortir, status otomatis
- Pesanan: verifikasi pembayaran, alur status, resi, invoice, pembayaran lunas otomatis tercatat di keuangan
- Keuangan: akun (kas, bank, e-wallet), transfer antar akun, piutang dan hutang, laporan laba rugi (basis kas), margin per strain, arus kas bulanan, ekspor CSV
- Pengaturan toko: rekening, QRIS, e-wallet, COD, ongkir, kupon
- Backup dan restore data (JSON)

## Teknologi

React 18, Vite 5, Tailwind CSS 3, Recharts, lucide-react. Data: `localStorage`. Foto dikompres ke WebP (maks. sekitar 200 KB) dengan HTML5 Canvas.

## Menjalankan

Prasyarat: Node.js (LTS) dan npm.

```bash
npm install
npm run dev          # mode normal (data kosong, penjual membuat password saat pertama masuk)
npm run dev:demo     # mode demo di http://localhost:5174 (data contoh + akun demo)
npm test             # jalankan tes otomatis (Vitest)
npm run lint         # periksa kode dengan ESLint
npm run format       # rapikan gaya penulisan dengan Prettier
npm run build:demo   # build versi demo untuk deploy
```

Mode demo memakai port berbeda (5174) agar penyimpanan browsernya terpisah dari mode normal.

**Akun demo:** penjual `admin` / `demo1234`, customer `demo` / `demo1234` (atau daftar akun baru). Di mode demo tersedia tombol **Reset data demo**.

## Struktur singkat

```
src/
  App.jsx                 alur login, peran, dan halaman
  config.js               mode demo dan konfigurasi
  utils/                  storage (hook localStorage, kompresi foto, tanggal), finance, orders, auth
  components/             halaman admin, toko customer, checkout, editor foto, koin 3D, dll.
  components/finance/     halaman Keuangan dipecah: kerangka + satu file per tab + jendela isian
.github/workflows/        deploy demo ke GitHub Pages
```

## Keputusan teknis

- **Keuangan basis kas.** Saldo akun = saldo awal + pemasukan - pengeluaran +/- transfer. Pesanan yang ditandai lunas otomatis membuat transaksi "Penjualan" dan "Ongkir Diterima".
- **Kompatibilitas data lama.** `normalizeOrder` mengubah pesanan format lama agar tetap tampil setelah skema berubah.
- **Tanggal selalu lokal.** Menghindari bug zona waktu yang terjadi bila `toISOString()` (UTC) dipakai untuk tanggal WIB.
- **Setiap halaman punya alamat (React Router, mode hash).** Contoh: `/#/admin/batch` dan `/#/toko/pesanan`. Tombol Kembali, muat ulang, dan tautan langsung berfungsi. Mode hash dipilih karena GitHub Pages tidak bisa mengarahkan alamat dalam (tanpa `#`) ke aplikasi satu halaman. Alamat dijaga per peran: customer tidak bisa membuka `/admin`, dan yang belum login selalu diarahkan ke `/login`. Catatan: penjagaan ini hanya mengatur tampilan; keamanan sungguhan baru ada setelah backend (Tahap 3).
- **Logika dipisah dari tampilan.** Hitungan laporan keuangan (total per kategori, margin per strain, arus kas, koreksi saldo) berada di `utils/finance.js` sebagai fungsi murni, sedangkan komponen di `components/finance/` hanya menampilkan. Hasilnya mudah diuji dan file tidak lagi sepanjang 800 baris.
- **Tes otomatis untuk logika bisnis.** Fungsi hitungan (umur batch, status, saldo akun, laporan keuangan, rentang periode, normalisasi pesanan) diuji dengan Vitest. Waktu dibekukan dan zona waktu dikunci ke WIB agar tes konsisten, dan satu tes khusus menjaga bug tanggal UTC tidak kembali. GitHub Actions menjalankan lint (ESLint), pengecekan format (Prettier), tes, dan build di setiap push.
- **Mulai dari `localStorage`** agar bisa dipakai tanpa server saat usaha baru berjalan, dengan rencana pindah ke backend setelah alur bisnisnya teruji.

## Keterbatasan (jujur)

- Data hanya tersimpan di browser, sehingga **tidak sinkron antar perangkat**. Pesanan customer di HP tidak otomatis muncul di perangkat penjual.
- Login dilakukan di sisi browser. Cukup untuk demo, **belum aman untuk produksi**.
- Total harga dan stok dihitung di sisi klien.
- Penyimpanan browser terbatas (sekitar 5 MB); halaman Pengaturan menampilkan perkiraan pemakaian.
- Belum ada pembayaran otomatis. Tes otomatis baru mencakup logika hitungan (folder `utils`), belum tampilan komponen.

## Rencana

1. Rapikan kode: ~~React Router, ESLint dan Prettier, tes Vitest, GitHub Actions~~ (selesai); tersisa memecah file komponen besar dan merapikan tema cyber menjadi CSS variables
2. Backend **Supabase**: Auth, Postgres dengan Row Level Security, Storage untuk foto, Realtime untuk pesanan, fungsi server untuk menghitung total pesanan
3. (Opsional) Integrasi pembayaran Midtrans mode sandbox

## Catatan pengembangan

Proyek ini dikembangkan dengan bantuan AI (Claude). Kebutuhan bisnis, rancangan fitur, pengujian, dan penggunaan nyata di usaha berasal dari saya sebagai pemilik.

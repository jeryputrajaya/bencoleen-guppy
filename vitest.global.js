// Dijalankan sekali sebelum semua tes: kunci zona waktu ke WIB supaya hasil tes
// sama di laptop, di GitHub, atau di mana pun.
export default function setup() {
  process.env.TZ = 'Asia/Jakarta';
}

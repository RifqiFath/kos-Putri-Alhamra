// Utilitas tanggal untuk tagihan. Semua tanggal berbentuk teks "YYYY-MM-DD" dan dihitung
// dalam WIB (Asia/Jakarta), supaya hasilnya sama di laptop maupun di VM yang berzona UTC.
// Sengaja tidak memakai objek Date untuk tanggal kalender agar tidak tergeser zona waktu.

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const pad = (n) => String(n).padStart(2, '0');
const gabung = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const pecah = (tanggal) => {
  const [y, m, d] = tanggal.split('-').map(Number);
  return { y, m, d };
};
const hariDalamBulan = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

// Tanggal hari ini menurut WIB, contoh "2026-12-01"
const hariIniWIB = (sekarang = new Date()) => {
  const bagian = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(sekarang);
  const ambil = (tipe) => bagian.find((b) => b.type === tipe).value;
  return `${ambil('year')}-${ambil('month')}-${ambil('day')}`;
};

// Tambah n bulan ke sebuah tanggal. Hari dijaga dari tanggal jangkar dan dipotong di akhir bulan:
// 31 Jan + 1 bulan = 28/29 Feb, 31 Jan + 2 bulan = 31 Mar (tidak "bergeser" jadi 28 Mar).
const tambahBulan = (tanggal, n, hariJangkar) => {
  const { y, m, d } = pecah(tanggal);
  const hari = hariJangkar || d;
  const total = y * 12 + (m - 1) + n;
  const y2 = Math.floor(total / 12);
  const m2 = (total % 12) + 1;
  return gabung(y2, m2, Math.min(hari, hariDalamBulan(y2, m2)));
};

const tambahHari = (tanggal, n) => {
  const { y, m, d } = pecah(tanggal);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return gabung(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
};

const periodeDari = (tanggal) => tanggal.slice(0, 7); // "2026-02"

// Jatuh tempo pembayaran ke-m, dengan m = jumlah bulan sejak tanggal masuk (jangkar).
// Aturan pemilik: pembayaran pertama (m = 0) tepat di tanggal masuk. Pembayaran berikutnya jatuh
// SEHARI SEBELUM tanggal "ulang bulan": pada tanggal (hari masuk - 1) di bulan ke-m, dipotong di
// akhir bulan kalau bulannya lebih pendek. Masuk tanggal 1 -> hari terakhir bulan sebelumnya.
// Contoh masuk 31 Okt: 31 Okt, 30 Nov, 30 Des, 30 Jan, 28 Feb. Masuk 5 Jan: 5 Jan, 4 Feb, 4 Mar.
// Masuk 1 Feb: 1 Feb, 28 Feb, 31 Mar.
const jatuhTempoKe = (tanggalMasuk, m) => {
  if (m === 0) return tanggalMasuk;
  const { y, m: bulan, d } = pecah(tanggalMasuk);
  const total = y * 12 + (bulan - 1) + m;
  const y2 = Math.floor(total / 12);
  const m2 = (total % 12) + 1;
  if (d === 1) return tambahHari(gabung(y2, m2, 1), -1);
  return gabung(y2, m2, Math.min(d - 1, hariDalamBulan(y2, m2)));
};

// Periode ("YYYY-MM") = bulan AWAL masa sewa yang dibayar oleh pembayaran ke-m.
// Memakai bulan awal masa sewa (bukan bulan jatuh tempo) supaya dua jatuh tempo di bulan yang sama
// (masuk tanggal 1: 1 Feb dan 28 Feb) tidak bentrok pada UNIQUE (hunian_id, periode).
const geserPeriode = (periode, n) => {
  const [y, m] = periode.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
};
const periodeKe = (tanggalMasuk, m) => geserPeriode(periodeDari(tanggalMasuk), m);

// Selisih bulan dari bulan tanggal masuk ke sebuah periode ("YYYY-MM")
const selisihPeriode = (tanggalMasuk, periode) => {
  const a = pecah(tanggalMasuk);
  const [py, pm] = periode.split('-').map(Number);
  return py * 12 + pm - (a.y * 12 + a.m);
};

const namaBulanTahun = (periode) => `${NAMA_BULAN[Number(periode.slice(5, 7)) - 1]} ${periode.slice(0, 4)}`;

// "Januari 2027" untuk 1 bulan, "Januari - Maret 2027" atau "November 2026 - Januari 2027" untuk beberapa bulan
const labelPeriode = (periode, jumlahBulan = 1) => {
  const n = Number(jumlahBulan) || 1;
  if (n <= 1) return namaBulanTahun(periode);
  const akhir = geserPeriode(periode, n - 1);
  if (akhir.slice(0, 4) === periode.slice(0, 4)) {
    return `${NAMA_BULAN[Number(periode.slice(5, 7)) - 1]} - ${namaBulanTahun(akhir)}`;
  }
  return `${namaBulanTahun(periode)} - ${namaBulanTahun(akhir)}`;
};

module.exports = {
  hariIniWIB, tambahBulan, tambahHari, periodeDari, labelPeriode,
  jatuhTempoKe, periodeKe, geserPeriode, selisihPeriode,
};

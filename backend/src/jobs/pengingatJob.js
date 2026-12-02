const { hariIniWIB } = require('../utils/tanggal');
const { terbitkanTagihan } = require('../services/tagihanService');
const { tandaiTerlambat, kirimPengingat } = require('../services/pengingatService');

const INTERVAL_MS = 15 * 60 * 1000; // dicek tiap 15 menit
let sedangJalan = false;

// Setiap langkah dibungkus sendiri, supaya satu langkah yang gagal tidak menghentikan yang lain.
const jalankanSiklus = async (sekarang = new Date()) => {
  if (sedangJalan) return { dilewati: 'masih_berjalan' }; // putaran sebelumnya belum selesai
  sedangJalan = true;
  try {
    const hasil = { dilewati: null };
    const langkah = async (nama, fn) => {
      try { hasil[nama] = await fn(); } catch (err) { hasil[nama] = null; console.error(`[job pengingat] ${nama} gagal:`, err.message); }
    };
    const hariIni = hariIniWIB(sekarang);
    await langkah('tagihan_terbit', async () => (await terbitkanTagihan(hariIni)).length);
    await langkah('ditandai_terlambat', () => tandaiTerlambat(hariIni));
    await langkah('pengingat', () => kirimPengingat({ sekarang }));
    return hasil;
  } finally {
    sedangJalan = false;
  }
};

// Dipanggil sekali dari server.js. Mati kalau JALANKAN_JOB=false di .env
// (disarankan di laptop pengembang; nyalakan hanya di server/VM yang memang harus mengirim pengingat).
const mulai = ({ intervalMs = INTERVAL_MS, tundaAwalMs = 10000 } = {}) => {
  if (process.env.JALANKAN_JOB === 'false') {
    console.log('[job pengingat] dimatikan (JALANKAN_JOB=false)');
    return null;
  }
  const putar = () => jalankanSiklus().then((h) => {
    if (h.tagihan_terbit || (h.pengingat && h.pengingat.terkirim)) console.log('[job pengingat]', JSON.stringify(h));
  }).catch((err) => console.error('[job pengingat] galat:', err.message));
  const awal = setTimeout(putar, tundaAwalMs);
  const berkala = setInterval(putar, intervalMs);
  awal.unref(); berkala.unref();
  console.log(`[job pengingat] aktif, dicek tiap ${Math.round(intervalMs / 60000)} menit`);
  return { hentikan: () => { clearTimeout(awal); clearInterval(berkala); } };
};

module.exports = { jalankanSiklus, mulai };

const { hariIniWIB } = require('../../utils/tanggal');
const pengeluaranRepo = require('./pengeluaran.repository');

const KATEGORI = ['listrik_air', 'gaji_staff', 'perbaikan', 'kebersihan', 'lain_lain'];

/**
 * Membuat objek Error dengan properti statusCode untuk penanganan galat HTTP di controller.
 * @param {number} status - Kode status HTTP.
 * @param {string} pesan - Pesan galat yang akan dikembalikan ke klien.
 * @returns {Error} Objek Error dengan statusCode terpasang.
 */
const buatGalat = (status, pesan) => {
  const err = new Error(pesan);
  err.statusCode = status;
  return err;
};

/**
 * Memvalidasi apakah string tanggal berformat YYYY-MM-DD dan merupakan tanggal kalender yang nyata.
 * @param {string} t - String tanggal yang akan diperiksa.
 * @returns {boolean} True jika format dan tanggal kalender valid.
 */
const tanggalValid = (t) => {
  if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const [y, m, d] = t.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

/**
 * Memetakan baris pengeluaran dari database ke format objek transaksi buku kas untuk respons API.
 * @param {Object} r - Baris data pengeluaran dari database.
 * @returns {Object} Objek transaksi pengeluaran terformat.
 */
const petakan = (r) => ({
  id: `EXP-${r.pengeluaran_id}`,
  payment_id: null,
  kategori: r.kategori,
  jenis_kas: 'pengeluaran',
  nominal: Number(r.jumlah),
  keterangan: r.keterangan || '',
  tanggal_transaksi: r.tanggal,
});

/**
 * Memvalidasi input dan mencatat pengeluaran operasional baru oleh pemilik atau penjaga.
 * @param {Object} body - Payload body permintaan (kategori, nominal/jumlah, keterangan, tanggal_transaksi/tanggal).
 * @param {number} akunId - ID akun pencatat pengeluaran.
 * @returns {Promise<Object>} Objek transaksi pengeluaran yang baru dicatat.
 */
const catatPengeluaran = async (body, akunId) => {
  const b = body || {};
  const nominal = Number(b.nominal ?? b.jumlah);
  const keterangan = String(b.keterangan || '').trim();
  const tanggal = b.tanggal_transaksi ?? b.tanggal ?? hariIniWIB();

  if (!KATEGORI.includes(b.kategori)) {
    throw buatGalat(400, `Kategori harus salah satu dari: ${KATEGORI.join(', ')}`);
  }
  if (!Number.isFinite(nominal) || nominal <= 0 || nominal > 1e10) {
    throw buatGalat(400, 'Nominal harus berupa angka lebih dari 0');
  }
  if (keterangan.length > 500) {
    throw buatGalat(400, 'Keterangan maksimal 500 karakter');
  }
  if (!tanggalValid(tanggal)) {
    throw buatGalat(400, 'Tanggal harus berformat YYYY-MM-DD dan valid');
  }
  if (tanggal > hariIniWIB()) {
    throw buatGalat(400, 'Tanggal pengeluaran tidak boleh di masa depan');
  }

  const row = await pengeluaranRepo.simpanPengeluaran({
    kategori: b.kategori,
    nominal,
    tanggal,
    keterangan,
    dicatatOleh: akunId,
  });
  return petakan(row);
};

/**
 * Memvalidasi ID dan alasan, lalu membatalkan catatan pengeluaran yang belum dibatalkan sebelumnya.
 * @param {number|string} idMentah - ID pengeluaran dari parameter URL.
 * @param {Object} body - Payload body permintaan berisi `alasan`.
 * @param {number} akunId - ID akun pemilik yang melakukan pembatalan.
 * @returns {Promise<Object>} Objek transaksi pengeluaran yang telah dibatalkan.
 */
const batalkanPengeluaran = async (idMentah, body, akunId) => {
  const id = Number(idMentah);
  const alasan = String((body || {}).alasan || '').trim();
  if (!Number.isInteger(id) || id <= 0) {
    throw buatGalat(400, 'ID pengeluaran tidak valid');
  }
  if (!alasan) {
    throw buatGalat(400, 'Alasan pembatalan wajib diisi');
  }
  if (alasan.length > 500) {
    throw buatGalat(400, 'Alasan maksimal 500 karakter');
  }

  const row = await pengeluaranRepo.batalkanPengeluaran(id, akunId, alasan);
  if (!row) {
    const ada = await pengeluaranRepo.cekPengeluaranAda(id);
    if (ada) {
      throw buatGalat(409, 'Pengeluaran ini sudah dibatalkan');
    }
    throw buatGalat(404, 'Pengeluaran tidak ditemukan');
  }
  return petakan(row);
};

module.exports = {
  catatPengeluaran,
  batalkanPengeluaran,
};

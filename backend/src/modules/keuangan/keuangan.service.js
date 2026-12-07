const { statusUI } = require('../../services/tagihanService');
const { hariIniWIB, labelPeriode } = require('../../utils/tanggal');
const { rekapBulanan, bandingkanBulan } = require('../../services/rekapBulananService');
const keuanganRepo = require('./keuangan.repository');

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
 * Mengambil seluruh catatan buku kas dan memformat nominal serta keterangan pemasukan sewa kamar.
 * @returns {Promise<Array<Object>>} Daftar transaksi buku kas yang sudah terformat.
 */
const ambilBukuKas = async () => {
  const rows = await keuanganRepo.ambilBukuKasMentah();
  return rows.map((r) => ({
    id: r.id,
    payment_id: r.payment_id,
    kategori: r.kategori,
    jenis_kas: r.jenis_kas,
    nominal: Number(r.nominal),
    keterangan: r.jenis_kas === 'pemasukan'
      ? `Pelunasan sewa kamar ${r.nomor_kamar} (${r.nama}) - ${labelPeriode(r.periode, r.jumlah_bulan)}`
      : r.keterangan,
    tanggal_transaksi: r.tanggal_transaksi,
    dicatat_oleh: r.dicatat_oleh,
  }));
};

/**
 * Mengambil daftar transaksi buku kas dengan filter opsional `jenis_kas` dan `kategori`.
 * Jika role pengguna adalah penjaga, hanya menampilkan pengeluaran yang dicatat oleh penjaga tersebut.
 * @param {Object} filter - Parameter filter query (`jenis_kas`, `kategori`).
 * @param {Object} user - Data akun pengguna yang sedang login (`role`, `akun_id`).
 * @returns {Promise<Array<Object>>} Daftar transaksi yang lolos filter.
 */
const ambilDaftarTransaksi = async ({ jenis_kas: jenis, kategori }, user) => {
  if (jenis && jenis !== 'pemasukan' && jenis !== 'pengeluaran') {
    throw buatGalat(400, 'jenis_kas harus pemasukan atau pengeluaran');
  }
  let data = await ambilBukuKas();
  if (user.role === 'penjaga') {
    data = data.filter((t) => t.jenis_kas === 'pengeluaran' && t.dicatat_oleh === user.akun_id);
  }
  if (jenis) data = data.filter((t) => t.jenis_kas === jenis);
  if (kategori) data = data.filter((t) => t.kategori === kategori);
  return data;
};

/**
 * Menyusun ringkasan keuangan menyeluruh: total pemasukan, pengeluaran, saldo bersih,
 * status pelunasan/tunggakan tagihan kamar periode berjalan, serta perbandingan bulanan.
 * @returns {Promise<Object>} Objek ringkasan keuangan.
 */
const ambilRingkasan = async () => {
  const hariIni = hariIniWIB();
  const periodeIni = hariIni.slice(0, 7);
  const kas = await ambilBukuKas();

  const totalPemasukan = kas.filter((t) => t.jenis_kas === 'pemasukan').reduce((a, t) => a + t.nominal, 0);
  const totalPengeluaran = kas.filter((t) => t.jenis_kas === 'pengeluaran').reduce((a, t) => a + t.nominal, 0);

  const rows = await keuanganRepo.ambilTagihanPeriodeUntukRingkasan(periodeIni);
  const tagihan = rows.map((r) => ({
    nominal: Number(r.jumlah),
    sisa: Number(r.sisa),
    kamarId: r.kamar_id,
    jatuhTempo: r.jatuh_tempo,
    status: statusUI(r.status, r.status_pembayaran),
  }));

  const kamarLunas = tagihan.filter((t) => t.status === 'lunas').length;
  const kamarMenunggu = tagihan.filter((t) => t.status === 'menunggu_verifikasi').length;

  const belumLunas = tagihan.filter((t) => t.status === 'belum_bayar' || t.status === 'ditolak');
  const menunggak = belumLunas.filter((t) => t.jatuhTempo < hariIni);
  const belumJatuhTempo = belumLunas.filter((t) => t.jatuhTempo >= hariIni);

  // Menghitung jumlah kamar unik dari daftar tagihan
  const jumlahKamar = (daftar) => new Set(daftar.map((t) => t.kamarId)).size;
  // Menjumlahkan total sisa nominal tagihan dari daftar tagihan
  const jumlahSisa = (daftar) => daftar.reduce((a, t) => a + t.sisa, 0);

  return {
    total_pemasukan: totalPemasukan,
    total_pengeluaran: totalPengeluaran,
    saldo_bersih: totalPemasukan - totalPengeluaran,
    total_tagihan_kamar: tagihan.length,
    kamar_lunas: kamarLunas,
    kamar_menunggu: kamarMenunggu,
    kamar_menunggak: jumlahKamar(menunggak),
    tagihan_menunggak: menunggak.length,
    nominal_menunggak: jumlahSisa(menunggak),
    kamar_belum_jatuh_tempo: jumlahKamar(belumJatuhTempo),
    tagihan_belum_jatuh_tempo: belumJatuhTempo.length,
    nominal_belum_jatuh_tempo: jumlahSisa(belumJatuhTempo),
    persentase_pelunasan: tagihan.length ? Math.round((kamarLunas / tagihan.length) * 100) : 0,
    ...bandingkanBulan(kas, hariIni),
  };
};

/**
 * Mengambil data tren pemasukan dan pengeluaran bulanan untuk rentang beberapa bulan terakhir.
 * @param {number} [jumlahBulan=12] - Jumlah bulan ke belakang yang direkap (default 12).
 * @returns {Promise<Object>} Objek berisi periode saat ini, jumlah bulan, dan array rekap per bulan.
 */
const ambilTren = async (jumlahBulan = 12) => {
  const periodeIni = hariIniWIB().slice(0, 7);
  const kas = await ambilBukuKas();
  return {
    periode_ini: periodeIni,
    jumlah_bulan: jumlahBulan,
    bulan: rekapBulanan(kas, periodeIni, jumlahBulan),
  };
};

module.exports = {
  ambilDaftarTransaksi,
  ambilRingkasan,
  ambilTren,
};

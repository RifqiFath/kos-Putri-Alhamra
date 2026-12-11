const kebersihanRepo = require('./kebersihan.repository');

const DAFTAR_AREA = [
  { kode: 'lorong', nama: 'Area Tengah & Lorong' },
];
const KODE_AREA = DAFTAR_AREA.map((a) => a.kode);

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
 * Menyusun ringkasan status kebersihan seluruh area pada satu tanggal tertentu.
 * @param {string} tanggal - Tanggal target berformat YYYY-MM-DD.
 * @param {Array<Object>} baris - Daftar baris laporan dari database untuk tanggal tersebut.
 * @returns {Object} Ringkasan harian berisi tanggal, daftar area beserta statusnya, jumlah selesai, dan total area.
 */
const susunHari = (tanggal, baris) => {
  const peta = new Map(baris.map((b) => [b.area, b]));
  const area = DAFTAR_AREA.map((a) => {
    const b = peta.get(a.kode);
    return {
      kode: a.kode,
      nama: a.nama,
      selesai: Boolean(b),
      dicek_pada: b?.dicek_pada || null,
      petugas_id: b?.petugas_id || null,
      nama_petugas: b?.nama_petugas || null,
      foto: b?.foto || null,
      catatan: b?.catatan || null,
    };
  });
  return {
    tanggal,
    area,
    jumlah_selesai: area.filter((a) => a.selesai).length,
    total_area: area.length,
  };
};

/**
 * Mengambil checklist kebersihan seluruh area untuk hari ini (WIB).
 * @returns {Promise<Object>} Ringkasan checklist kebersihan hari ini.
 */
const ambilChecklistHariIni = async () => {
  const hari = await kebersihanRepo.ambilTanggalHariIni();
  const rows = await kebersihanRepo.ambilLaporanPadaTanggal(hari);
  return susunHari(hari, rows);
};

/**
 * Mengambil riwayat kepatuhan kebersihan harian dalam rentang jumlah hari tertentu (1–90 hari, default 7).
 * @param {number|string} hariMentah - Jumlah hari riwayat yang diminta dari query parameter.
 * @returns {Promise<Object>} Ringkasan riwayat harian beserta persentase penyelesaian keseluruhan.
 */
const ambilRiwayat = async (hariMentah) => {
  const jumlahHari = Math.min(Math.max(parseInt(hariMentah, 10) || 7, 1), 90);
  const tanggal = await kebersihanRepo.ambilDaftarTanggal(jumlahHari);
  const rows = await kebersihanRepo.ambilLaporanRentangTanggal(
    tanggal[tanggal.length - 1],
    tanggal[0]
  );

  const perTanggal = new Map(tanggal.map((t) => [t, []]));
  rows.forEach((r) => perTanggal.get(r.tanggal)?.push(r));

  const hari = tanggal.map((t) => susunHari(t, perTanggal.get(t)));
  const totalSlot = hari.length * DAFTAR_AREA.length;
  const totalSelesai = hari.reduce((n, h) => n + h.jumlah_selesai, 0);

  return {
    jumlah_hari: jumlahHari,
    area: DAFTAR_AREA,
    hari,
    persen_selesai: totalSlot ? Math.round((totalSelesai / totalSlot) * 100) : 0,
  };
};

/**
 * Mencatat atau memperbarui laporan kebersihan suatu area beserta unggahan foto bukti ke storage.
 * Mengirim notifikasi ke pemilik jika seluruh area hari ini baru saja selesai seluruhnya.
 * @param {Object} param - Data laporan (kode, catatanMentah, file, petugasId).
 * @returns {Promise<{statusCode: number, pesan: string, ringkasan: Object}>} Hasil penyimpanan dan ringkasan hari ini.
 */
const kirimLaporanArea = async ({ kode, catatanMentah, file, petugasId }) => {
  if (!KODE_AREA.includes(kode)) {
    throw buatGalat(404, 'Area tidak dikenal');
  }
  if (!file) {
    throw buatGalat(400, 'Foto bukti area yang sudah bersih wajib dilampirkan');
  }

  const catatan = typeof catatanMentah === 'string' ? catatanMentah.trim().slice(0, 300) : '';
  const hari = await kebersihanRepo.ambilTanggalHariIni();
  const lama = await kebersihanRepo.cariFotoArea(hari, kode);

  const ekstensi = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.mimetype];
  const path = `kebersihan/${hari}/${kode}-${Date.now()}.${ekstensi}`;

  let urlPublik;
  try {
    urlPublik = await kebersihanRepo.unggahFotoStorage(path, file.buffer, file.mimetype);
  } catch (err) {
    console.error(err.message);
    throw buatGalat(502, 'Gagal mengunggah foto ke penyimpanan');
  }

  await kebersihanRepo.simpanAtauPerbaruiArea({
    tanggal: hari,
    kode,
    petugasId,
    catatan,
    urlFoto: urlPublik,
  });

  if (lama?.foto) {
    kebersihanRepo.hapusFotoStorage(lama.foto);
  }

  const rows = await kebersihanRepo.ambilLaporanPadaTanggal(hari);
  const ringkasan = susunHari(hari, rows);

  if (!lama && ringkasan.jumlah_selesai === ringkasan.total_area) {
    await kebersihanRepo.kirimNotifikasiSelesaiPemilik(ringkasan.total_area);
  }

  const namaArea = DAFTAR_AREA.find((a) => a.kode === kode).nama;
  return {
    statusCode: lama ? 200 : 201,
    pesan: lama ? `Foto ${namaArea} diperbarui` : `${namaArea} ditandai bersih`,
    ringkasan,
  };
};

/**
 * Membatalkan laporan kebersihan hari ini untuk area tertentu yang sebelumnya dikirim oleh petugas terkait.
 * Menghapus file foto lama dari storage jika ada.
 * @param {Object} param - Parameter pembatalan (kode, petugasId).
 * @returns {Promise<Object>} Ringkasan checklist kebersihan hari ini setelah pembatalan.
 */
const batalkanLaporanArea = async ({ kode, petugasId }) => {
  if (!KODE_AREA.includes(kode)) {
    throw buatGalat(404, 'Area tidak dikenal');
  }
  const hari = await kebersihanRepo.ambilTanggalHariIni();
  const terhapus = await kebersihanRepo.hapusLaporanArea(hari, kode, petugasId);
  if (!terhapus) {
    throw buatGalat(404, 'Tidak ada laporan hari ini untuk area ini yang bisa kamu batalkan');
  }

  if (terhapus.foto) {
    kebersihanRepo.hapusFotoStorage(terhapus.foto);
  }

  const rows = await kebersihanRepo.ambilLaporanPadaTanggal(hari);
  return susunHari(hari, rows);
};

module.exports = {
  DAFTAR_AREA,
  ambilChecklistHariIni,
  ambilRiwayat,
  kirimLaporanArea,
  batalkanLaporanArea,
};

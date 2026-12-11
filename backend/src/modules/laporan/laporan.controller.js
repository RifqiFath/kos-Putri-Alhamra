const service = require('./laporan.service');

// Kirim respons error terstruktur ke klien (4xx untuk GalatBisnis, 500 untuk error tak terduga)
const balasGalat = (res, err) => {
  if (err instanceof service.GalatBisnis) {
    return res.status(err.status).json({ sukses: false, pesan: err.message });
  }
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Handler POST /api/v1/laporan/prediksi: jalankan pratinjau klasifikasi AI dari judul & deskripsi
const prediksiKategori = async (req, res) => {
  try {
    const data = await service.prediksiKategori(req.body);
    return res.json({ sukses: true, pesan: 'Prediksi berhasil', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler GET /api/v1/laporan: ambil daftar laporan (opsional filter query status)
const daftarLaporan = async (req, res) => {
  try {
    const data = await service.daftarLaporan({ user: req.user, status: req.query.status });
    return res.json({ sukses: true, pesan: 'Daftar laporan berhasil dimuat', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler GET /api/v1/laporan/:id: ambil detail lengkap laporan beserta foto dan riwayatnya
const detailLaporan = async (req, res) => {
  try {
    const data = await service.detailLaporan({ id: req.params.id, user: req.user });
    return res.json({ sukses: true, pesan: 'Detail laporan berhasil dimuat', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler POST /api/v1/laporan: buat laporan kerusakan baru dan kembalikan data laporan (201)
const buatLaporan = async (req, res) => {
  try {
    const data = await service.buatLaporan({ body: req.body, user: req.user });
    return res.status(201).json({ sukses: true, pesan: 'Laporan berhasil dibuat', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /api/v1/laporan/:id/status (penjaga): ubah status laporan (diproses, selesai, ditolak) atau perbarui catatan
const ubahStatusLaporan = async (req, res) => {
  try {
    const { hanyaCatatan, status, data } = await service.ubahStatusLaporan({
      id: req.params.id,
      body: req.body,
      user: req.user,
    });
    return res.json({
      sukses: true,
      pesan: hanyaCatatan ? 'Catatan penanganan diperbarui' : `Status laporan diubah menjadi ${status}`,
      data,
    });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /api/v1/laporan/:id (penghuni pelapor): edit judul, deskripsi, atau lokasi laporan selama status menunggu
const editLaporan = async (req, res) => {
  try {
    const { adaPerubahan, data } = await service.editLaporan({
      id: req.params.id,
      body: req.body,
      user: req.user,
    });
    return res.json({
      sukses: true,
      pesan: adaPerubahan ? 'Laporan berhasil diperbarui' : 'Tidak ada perubahan',
      data,
    });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /api/v1/laporan/:id/batal (penghuni pelapor): batalkan laporan selama status masih menunggu
const batalkanLaporan = async (req, res) => {
  try {
    const data = await service.batalkanLaporan({ id: req.params.id, body: req.body, user: req.user });
    return res.json({ sukses: true, pesan: 'Laporan dibatalkan', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /api/v1/laporan/:id/kategori (pemilik, penjaga): koreksi kategori dan/atau prioritas hasil prediksi AI
const koreksiKategori = async (req, res) => {
  try {
    const { perubahan, data } = await service.koreksiKategori({
      id: req.params.id,
      body: req.body,
      user: req.user,
    });
    return res.json({ sukses: true, pesan: `Dikoreksi: ${perubahan}`, data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /api/v1/laporan/:id/tinjau (pemilik, penjaga): konfirmasi tebakan kategori & prioritas AI sudah benar
const konfirmasiKategori = async (req, res) => {
  try {
    const data = await service.konfirmasiKategori({
      id: req.params.id,
      body: req.body,
      user: req.user,
    });
    return res.json({ sukses: true, pesan: 'Kategori dikonfirmasi', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /api/v1/laporan/:id/hasil (pemilik): terima hasil perbaikan atau minta penjaga memperbaiki ulang
const periksaHasil = async (req, res) => {
  try {
    const { keputusan, data } = await service.periksaHasil({
      id: req.params.id,
      body: req.body,
      user: req.user,
    });
    return res.json({
      sukses: true,
      pesan: keputusan === 'terima' ? 'Hasil perbaikan diterima' : 'Laporan dikembalikan ke penjaga untuk diperbaiki ulang',
      data,
    });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler GET /api/v1/laporan/ringkasan (pemilik, penjaga): ambil statistik ringkasan laporan per kategori
const ringkasanLaporan = async (req, res) => {
  try {
    const data = await service.ringkasanLaporan(req.query.bulan);
    return res.json({ sukses: true, pesan: 'Ringkasan laporan berhasil dimuat', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler GET /api/v1/laporan/penjaga (pemilik): ambil daftar penjaga aktif beserta beban tugasnya
const daftarPenjaga = async (req, res) => {
  try {
    const data = await service.daftarPenjaga();
    return res.json({ sukses: true, pesan: 'Daftar penjaga berhasil dimuat', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler PATCH /api/v1/laporan/:id/tugaskan (pemilik): tugaskan atau pindahkan laporan ke penjaga tertentu
const tugaskanPenjaga = async (req, res) => {
  try {
    const { pesan, data } = await service.tugaskanPenjaga({
      id: req.params.id,
      body: req.body,
      user: req.user,
    });
    return res.json({ sukses: true, pesan, data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler POST /api/v1/laporan/:id/foto: unggah file foto kerusakan, proses, atau hasil perbaikan (201)
const unggahFoto = async (req, res) => {
  try {
    const data = await service.unggahFoto({
      id: req.params.id,
      body: req.body,
      file: req.file,
      user: req.user,
    });
    return res.status(201).json({ sukses: true, pesan: 'Foto berhasil diunggah', data });
  } catch (err) {
    return balasGalat(res, err);
  }
};

// Handler GET /api/v1/laporan/ai/status (pemilik): periksa status ketersediaan layanan AI
const statusAI = async (req, res) => {
  try {
    const hasil = await service.statusAI();
    return res.json({ sukses: true, pesan: hasil.pesan, data: hasil });
  } catch (err) {
    return balasGalat(res, err);
  }
};

module.exports = {
  daftarLaporan,
  detailLaporan,
  buatLaporan,
  ubahStatusLaporan,
  prediksiKategori,
  editLaporan,
  batalkanLaporan,
  koreksiKategori,
  konfirmasiKategori,
  daftarPenjaga,
  tugaskanPenjaga,
  unggahFoto,
  statusAI,
  ringkasanLaporan,
  periksaHasil,
};

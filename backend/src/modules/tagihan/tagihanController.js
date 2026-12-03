const pool = require('../../config/db');
const { ambilTagihan, terbitkanTagihan } = require('../../services/tagihanService');

const STATUS_UI = ['belum_bayar', 'menunggu_verifikasi', 'lunas', 'ditolak'];

// GET /tagihan?status=lunas  -> pemilik: semua tagihan; penghuni: hanya tagihan kamarnya
const daftarTagihan = async (req, res) => {
  try {
    const { status } = req.query;
    if (status && !STATUS_UI.includes(status)) {
      return res.status(400).json({ sukses: false, pesan: 'Filter status tidak dikenal' });
    }
    let data = await ambilTagihan(pool, { akunId: req.user.akun_id, role: req.user.role });
    if (status) data = data.filter((t) => t.status === status);
    return res.json({ sukses: true, pesan: 'Daftar tagihan berhasil dimuat', data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// GET /tagihan/:id  -> termasuk foto bukti transfer
const detailTagihan = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sukses: false, pesan: 'ID tagihan tidak valid' });
    }
    const [data] = await ambilTagihan(pool, {
      akunId: req.user.akun_id, role: req.user.role, id, sertakanBukti: true,
    });
    if (!data) return res.status(404).json({ sukses: false, pesan: 'Tagihan tidak ditemukan' });
    return res.json({ sukses: true, pesan: 'Detail tagihan berhasil dimuat', data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// POST /tagihan/terbitkan  -> pemilik memicu penerbitan manual (cron memakai fungsi yang sama)
const terbitkan = async (req, res) => {
  try {
    const data = await terbitkanTagihan();
    return res.json({
      sukses: true,
      pesan: data.length ? `${data.length} tagihan baru diterbitkan` : 'Tidak ada tagihan baru yang perlu diterbitkan',
      data,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { daftarTagihan, detailTagihan, terbitkan };

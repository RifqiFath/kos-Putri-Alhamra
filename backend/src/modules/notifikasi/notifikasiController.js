const pool = require('../../config/db');

const SELECT = `SELECT notifikasi_id AS id, judul, pesan, tipe, is_read, created_at FROM notifikasi`;

// GET /notifikasi?belum_dibaca=true&limit=50  -> notifikasi milik akun yang login
const daftarNotifikasi = async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
    const hanyaBelum = req.query.belum_dibaca === 'true';
    const { rows } = await pool.query(
      `${SELECT} WHERE akun_id = $1 ${hanyaBelum ? 'AND is_read = false' : ''}
        ORDER BY created_at DESC, notifikasi_id DESC LIMIT $2`,
      [req.user.akun_id, limit]
    );
    return res.json({ sukses: true, pesan: 'Notifikasi berhasil dimuat', data: rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// GET /notifikasi/belum-dibaca  -> untuk angka di ikon lonceng
const jumlahBelumDibaca = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT count(*)::int AS jumlah FROM notifikasi WHERE akun_id = $1 AND is_read = false', [req.user.akun_id]
    );
    return res.json({ sukses: true, pesan: 'Jumlah notifikasi belum dibaca', data: rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// PATCH /notifikasi/:id/baca  -> hanya boleh untuk notifikasi miliknya sendiri
const tandaiDibaca = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sukses: false, pesan: 'ID notifikasi tidak valid' });
    }
    const { rows } = await pool.query(
      `UPDATE notifikasi SET is_read = true WHERE notifikasi_id = $1 AND akun_id = $2
       RETURNING notifikasi_id AS id, judul, pesan, tipe, is_read, created_at`,
      [id, req.user.akun_id]
    );
    if (!rows[0]) return res.status(404).json({ sukses: false, pesan: 'Notifikasi tidak ditemukan' });
    return res.json({ sukses: true, pesan: 'Notifikasi ditandai sudah dibaca', data: rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// PATCH /notifikasi/baca-semua
const tandaiSemuaDibaca = async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'UPDATE notifikasi SET is_read = true WHERE akun_id = $1 AND is_read = false', [req.user.akun_id]
    );
    return res.json({ sukses: true, pesan: `${rowCount} notifikasi ditandai sudah dibaca`, data: { jumlah: rowCount } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { daftarNotifikasi, jumlahBelumDibaca, tandaiDibaca, tandaiSemuaDibaca };

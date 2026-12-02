const pool = require('../../config/db');

// GET /api/v1/notifikasi?belum_dibaca=1   (semua role, hanya milik sendiri)
// -> { notifikasi: [...30 terbaru], jumlah_belum_dibaca }
const daftarNotifikasi = async (req, res) => {
  const hanyaBelumDibaca = ['1', 'true'].includes(String(req.query.belum_dibaca));
  try {
    const { rows } = await pool.query(
      `SELECT notifikasi_id, judul, pesan, tipe, is_read, created_at,
              to_jsonb(n) ->> 'tautan' AS tautan   -- tetap jalan walau migrasi 009 belum dijalankan
         FROM notifikasi n
        WHERE akun_id = $1 AND ($2::boolean IS FALSE OR is_read = FALSE)
        ORDER BY created_at DESC, notifikasi_id DESC
        LIMIT 30`,
      [req.user.akun_id, hanyaBelumDibaca]
    );
    const jumlah = await pool.query(
      'SELECT COUNT(*)::int AS n FROM notifikasi WHERE akun_id = $1 AND is_read = FALSE',
      [req.user.akun_id]
    );
    return res.json({
      sukses: true,
      pesan: 'Notifikasi berhasil dimuat',
      data: { notifikasi: rows, jumlah_belum_dibaca: jumlah.rows[0].n },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// PATCH /api/v1/notifikasi/:id/baca
const tandaiDibaca = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ sukses: false, pesan: 'ID notifikasi tidak valid' });
  }
  try {
    const { rowCount } = await pool.query(
      'UPDATE notifikasi SET is_read = TRUE WHERE notifikasi_id = $1 AND akun_id = $2',
      [id, req.user.akun_id]
    );
    if (!rowCount) return res.status(404).json({ sukses: false, pesan: 'Notifikasi tidak ditemukan' });
    return res.json({ sukses: true, pesan: 'Notifikasi ditandai sudah dibaca' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// PATCH /api/v1/notifikasi/baca-semua
const tandaiSemuaDibaca = async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'UPDATE notifikasi SET is_read = TRUE WHERE akun_id = $1 AND is_read = FALSE',
      [req.user.akun_id]
    );
    return res.json({ sukses: true, pesan: `${rowCount} notifikasi ditandai sudah dibaca` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { daftarNotifikasi, tandaiDibaca, tandaiSemuaDibaca };

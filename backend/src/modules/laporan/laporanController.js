const pool = require('../../config/db');

const STATUS_VALID = ['menunggu', 'diproses', 'selesai', 'ditolak'];

// GET /api/v1/laporan?status=menunggu
const daftarLaporan = async (req, res) => {
  try {
    // Penghuni hanya boleh melihat laporannya sendiri
    const pelaporId = req.user.role === 'penghuni' ? req.user.akun_id : null;
    const status = req.query.status || null;

    const { rows } = await pool.query(
      `SELECT l.laporan_id, l.judul, l.deskripsi, l.lokasi_detail, l.kategori, l.prioritas,
              l.status, l.created_at, l.updated_at,
              a.nama AS nama_pelapor, k.nomor_kamar,
              (SELECT f.url FROM foto f
                WHERE f.laporan_id = l.laporan_id AND f.jenis = 'kerusakan'
                ORDER BY f.foto_id LIMIT 1) AS foto_kerusakan
         FROM laporan l
         JOIN akun a ON a.akun_id = l.pelapor_id
         LEFT JOIN kamar k ON k.kamar_id = l.kamar_id
        WHERE ($1::int IS NULL OR l.pelapor_id = $1)
          AND ($2::varchar IS NULL OR l.status = $2)
        ORDER BY l.created_at DESC`,
      [pelaporId, status]
    );

    return res.json({ sukses: true, pesan: 'Daftar laporan berhasil dimuat', data: rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// GET /api/v1/laporan/:id
const detailLaporan = async (req, res) => {
  try {
    const { id } = req.params;

    const { rows } = await pool.query(
      `SELECT l.*, a.nama AS nama_pelapor, k.nomor_kamar
         FROM laporan l
         JOIN akun a ON a.akun_id = l.pelapor_id
         LEFT JOIN kamar k ON k.kamar_id = l.kamar_id
        WHERE l.laporan_id = $1`,
      [id]
    );
    const laporan = rows[0];

    if (!laporan) {
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (req.user.role === 'penghuni' && laporan.pelapor_id !== req.user.akun_id) {
      return res.status(403).json({ sukses: false, pesan: 'Kamu tidak punya akses ke laporan ini' });
    }

    const foto = await pool.query(
      'SELECT foto_id, url, jenis, created_at FROM foto WHERE laporan_id = $1 ORDER BY foto_id',
      [id]
    );
    const pekerjaan = await pool.query(
      `SELECT p.pekerjaan_id, p.status, p.catatan, p.tanggal_mulai, p.tanggal_selesai,
              a.nama AS nama_penjaga
         FROM pekerjaan p JOIN akun a ON a.akun_id = p.penjaga_id
        WHERE p.laporan_id = $1`,
      [id]
    );

    return res.json({
      sukses: true,
      pesan: 'Detail laporan berhasil dimuat',
      data: { ...laporan, foto: foto.rows, pekerjaan: pekerjaan.rows[0] || null },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// POST /api/v1/laporan
const buatLaporan = async (req, res) => {
  try {
    const { judul, deskripsi, lokasi_detail } = req.body;
    let { kamar_id } = req.body;

    if (!judul || judul.trim() === '') {
      return res.status(400).json({ sukses: false, pesan: 'Judul laporan wajib diisi' });
    }
    if (judul.length > 100) {
      return res.status(400).json({ sukses: false, pesan: 'Judul maksimal 100 karakter' });
    }

    // Kalau penghuni tidak mengisi kamar_id, pakai kamar yang sedang ia tempati
    if (!kamar_id && req.user.role === 'penghuni') {
      const kamar = await pool.query(
        `SELECT h.kamar_id FROM hunian h
           JOIN penghuni p ON p.penghuni_id = h.penghuni_id
          WHERE p.akun_id = $1 AND h.status = 'aktif'
          ORDER BY h.tanggal_masuk DESC LIMIT 1`,
        [req.user.akun_id]
      );
      kamar_id = kamar.rows[0]?.kamar_id || null;
    }

    const { rows } = await pool.query(
      `INSERT INTO laporan (pelapor_id, kamar_id, judul, deskripsi, lokasi_detail)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user.akun_id, kamar_id, judul.trim(), deskripsi || null, lokasi_detail || null]
    );

    return res.status(201).json({ sukses: true, pesan: 'Laporan berhasil dibuat', data: rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// PATCH /api/v1/laporan/:id/status  body: { status, catatan }
const ubahStatusLaporan = async (req, res) => {
  const { id } = req.params;
  const { status, catatan } = req.body;

  if (!STATUS_VALID.includes(status)) {
    return res.status(400).json({
      sukses: false,
      pesan: `Status harus salah satu dari: ${STATUS_VALID.join(', ')}`,
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      'UPDATE laporan SET status = $1 WHERE laporan_id = $2 RETURNING *',
      [status, id]
    );
    if (!rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }

    if (status === 'diproses') {
      // Buat catatan pekerjaan kalau belum ada
      await client.query(
        `INSERT INTO pekerjaan (laporan_id, penjaga_id, catatan, status, tanggal_mulai)
         SELECT $1, $2, $3, 'dikerjakan', CURRENT_DATE
          WHERE NOT EXISTS (SELECT 1 FROM pekerjaan WHERE laporan_id = $1)`,
        [id, req.user.akun_id, catatan || null]
      );
    }

    if (status === 'selesai') {
      await client.query(
        `UPDATE pekerjaan
            SET status = 'selesai', tanggal_selesai = CURRENT_DATE,
                catatan = COALESCE($2, catatan)
          WHERE laporan_id = $1`,
        [id, catatan || null]
      );
    }

    await client.query('COMMIT');
    return res.json({ sukses: true, pesan: `Status laporan diubah menjadi ${status}`, data: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  } finally {
    client.release();
  }
};

module.exports = { daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan };
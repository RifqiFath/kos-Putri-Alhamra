const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const pool = require('../../config/db');

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

// Password sementara 10 karakter, tanpa huruf/angka yang mirip (0/O, 1/l/I)
const buatPasswordSementara = () => {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(10), (b) => huruf[b % huruf.length]).join('');
};

// Kapasitas kamar: tipe 'berdua' = 2 orang, selain itu 1
const kapasitasKamar = (tipe) => (String(tipe || '').toLowerCase().includes('berdua') ? 2 : 1);

// GET /api/v1/penghuni?status=aktif|keluar
const daftarPenghuni = async (req, res) => {
  const status = req.query.status === 'keluar' ? 'keluar' : 'aktif';
  try {
    const { rows } = await pool.query(
      `SELECT pg.penghuni_id, a.akun_id, a.nama, a.username AS email, a.no_hp, a.is_active,
              pg.asal_instansi, pg.alamat_asal, pg.kontak_darurat_nama, pg.kontak_darurat_hp,
              h.hunian_id, h.tanggal_masuk, h.tanggal_keluar, h.status AS status_hunian,
              k.kamar_id, k.nomor_kamar, k.tipe AS tipe_kamar,
              (SELECT COUNT(*)::int FROM tagihan t
                WHERE t.hunian_id = h.hunian_id AND t.status IN ('belum_bayar', 'sebagian', 'terlambat')
              ) AS tagihan_belum_lunas
         FROM penghuni pg
         JOIN akun a ON a.akun_id = pg.akun_id
         -- hunian terbaru tiap penghuni
         LEFT JOIN LATERAL (
           SELECT * FROM hunian hx WHERE hx.penghuni_id = pg.penghuni_id
            ORDER BY (hx.status = 'aktif') DESC, hx.tanggal_masuk DESC LIMIT 1
         ) h ON TRUE
         LEFT JOIN kamar k ON k.kamar_id = h.kamar_id
        WHERE ($1 = 'aktif' AND h.status = 'aktif')
           OR ($1 = 'keluar' AND (h.status IS DISTINCT FROM 'aktif'))
        ORDER BY ${status === 'aktif' ? 'k.nomor_kamar, a.nama' : 'h.tanggal_keluar DESC NULLS LAST, a.nama'}`,
      [status]
    );
    return res.json({ sukses: true, pesan: 'Daftar penghuni berhasil dimuat', data: rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// POST /api/v1/penghuni
// body: { nama, email, no_hp?, kamar_id, tanggal_masuk, asal_instansi?, alamat_asal?,
//         kontak_darurat_nama?, kontak_darurat_hp? }
const tambahPenghuni = async (req, res) => {
  const b = req.body || {};
  const nama = typeof b.nama === 'string' ? b.nama.trim() : '';
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const kamarId = Number(b.kamar_id);
  const tanggalMasuk = b.tanggal_masuk;

  if (!nama || nama.length > 100) {
    return res.status(400).json({ sukses: false, pesan: 'Nama wajib diisi (maksimal 100 karakter)' });
  }
  if (!POLA_EMAIL.test(email) || email.length > 50) {
    return res.status(400).json({ sukses: false, pesan: 'Email tidak valid (maksimal 50 karakter)' });
  }
  if (!kamarId) {
    return res.status(400).json({ sukses: false, pesan: 'Pilih kamar untuk penghuni' });
  }
  if (!POLA_TANGGAL.test(tanggalMasuk || '')) {
    return res.status(400).json({ sukses: false, pesan: 'Tanggal masuk wajib diisi (format YYYY-MM-DD)' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sudahAda = await client.query('SELECT 1 FROM akun WHERE LOWER(username) = $1', [email]);
    if (sudahAda.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ sukses: false, pesan: 'Email sudah dipakai akun lain' });
    }

    // Kunci baris kamar supaya dua pemilik tidak mengisi slot terakhir bersamaan
    const kamar = await client.query(
      'SELECT kamar_id, nomor_kamar, tipe, status FROM kamar WHERE kamar_id = $1 FOR UPDATE',
      [kamarId]
    );
    if (!kamar.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Kamar tidak ditemukan' });
    }
    if (kamar.rows[0].status === 'perbaikan') {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Kamar sedang dalam perbaikan' });
    }
    const terisi = await client.query(
      "SELECT COUNT(*)::int AS jumlah FROM hunian WHERE kamar_id = $1 AND status = 'aktif'",
      [kamarId]
    );
    if (terisi.rows[0].jumlah >= kapasitasKamar(kamar.rows[0].tipe)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false,
        pesan: `Kamar ${kamar.rows[0].nomor_kamar} sudah penuh`,
      });
    }

    const passwordSementara = buatPasswordSementara();
    const hash = await bcrypt.hash(passwordSementara, 10);

    const akun = await client.query(
      `INSERT INTO akun (username, password, nama, no_hp, role)
       VALUES ($1, $2, $3, $4, 'penghuni') RETURNING akun_id`,
      [email, hash, nama, b.no_hp || null]
    );
    const penghuni = await client.query(
      `INSERT INTO penghuni (akun_id, asal_instansi, alamat_asal, kontak_darurat_nama, kontak_darurat_hp)
       VALUES ($1, $2, $3, $4, $5) RETURNING penghuni_id`,
      [akun.rows[0].akun_id, b.asal_instansi || null, b.alamat_asal || null,
        b.kontak_darurat_nama || null, b.kontak_darurat_hp || null]
    );
    await client.query(
      `INSERT INTO hunian (penghuni_id, kamar_id, tanggal_masuk, status)
       VALUES ($1, $2, $3, 'aktif')`,
      [penghuni.rows[0].penghuni_id, kamarId, tanggalMasuk]
    );
    await client.query("UPDATE kamar SET status = 'terisi' WHERE kamar_id = $1", [kamarId]);

    await client.query('COMMIT');
    return res.status(201).json({
      sukses: true,
      pesan: `Penghuni ${nama} berhasil ditambahkan ke Kamar ${kamar.rows[0].nomor_kamar}`,
      data: {
        penghuni_id: penghuni.rows[0].penghuni_id,
        akun_id: akun.rows[0].akun_id,
        email,
        password_sementara: passwordSementara, // hanya dikirim sekali, tidak disimpan dalam bentuk asli
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  } finally {
    client.release();
  }
};

// PATCH /api/v1/penghuni/:id/keluar   body: { tanggal_keluar }
// Hunian diakhiri, akun dinonaktifkan, kamar kosong kalau tidak ada penghuni lain.
const akhiriHunian = async (req, res) => {
  const { id } = req.params;
  const tanggalKeluar = (req.body || {}).tanggal_keluar;

  if (!POLA_TANGGAL.test(tanggalKeluar || '')) {
    return res.status(400).json({ sukses: false, pesan: 'Tanggal keluar wajib diisi (format YYYY-MM-DD)' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const hunian = await client.query(
      `SELECT h.hunian_id, h.kamar_id, pg.akun_id, a.nama,
              ($2::date < h.tanggal_masuk) AS sebelum_masuk
         FROM hunian h
         JOIN penghuni pg ON pg.penghuni_id = h.penghuni_id
         JOIN akun a ON a.akun_id = pg.akun_id
        WHERE h.penghuni_id = $1 AND h.status = 'aktif'
        FOR UPDATE OF h`,
      [id, tanggalKeluar]
    );
    const h = hunian.rows[0];
    if (!h) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Penghuni tidak punya hunian aktif' });
    }
    if (h.sebelum_masuk) {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Tanggal keluar tidak boleh sebelum tanggal masuk' });
    }

    await client.query(
      "UPDATE hunian SET status = 'selesai', tanggal_keluar = $2 WHERE hunian_id = $1",
      [h.hunian_id, tanggalKeluar]
    );
    await client.query('UPDATE akun SET is_active = FALSE WHERE akun_id = $1', [h.akun_id]);
    await client.query(
      `UPDATE kamar SET status = 'kosong'
        WHERE kamar_id = $1 AND status = 'terisi'
          AND NOT EXISTS (SELECT 1 FROM hunian WHERE kamar_id = $1 AND status = 'aktif')`,
      [h.kamar_id]
    );

    const tunggakan = await client.query(
      `SELECT COUNT(*)::int AS jumlah FROM tagihan
        WHERE hunian_id = $1 AND status IN ('belum_bayar', 'sebagian', 'terlambat')`,
      [h.hunian_id]
    );

    await client.query('COMMIT');
    return res.json({
      sukses: true,
      pesan: `Hunian ${h.nama} diakhiri. Akun dinonaktifkan.`,
      data: { tagihan_belum_lunas: tunggakan.rows[0].jumlah },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  } finally {
    client.release();
  }
};

// POST /api/v1/penghuni/:id/reset-password
// Membuat password sementara baru untuk penghuni yang lupa password.
const resetPassword = async (req, res) => {
  const { id } = req.params;
  try {
    const passwordSementara = buatPasswordSementara();
    const hash = await bcrypt.hash(passwordSementara, 10);

    const { rows } = await pool.query(
      `UPDATE akun a SET password = $2
         FROM penghuni pg
        WHERE pg.akun_id = a.akun_id AND pg.penghuni_id = $1
       RETURNING a.nama, a.username AS email, a.is_active`,
      [id, hash]
    );
    if (!rows[0]) {
      return res.status(404).json({ sukses: false, pesan: 'Penghuni tidak ditemukan' });
    }
    if (!rows[0].is_active) {
      return res.json({
        sukses: true,
        pesan: `Password ${rows[0].nama} direset, tetapi akunnya nonaktif (sudah keluar) sehingga tetap tidak bisa login`,
        data: { email: rows[0].email, password_sementara: passwordSementara },
      });
    }
    return res.json({
      sukses: true,
      pesan: `Password ${rows[0].nama} berhasil direset`,
      data: { email: rows[0].email, password_sementara: passwordSementara },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { daftarPenghuni, tambahPenghuni, akhiriHunian, resetPassword };

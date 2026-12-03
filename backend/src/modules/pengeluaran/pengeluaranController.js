const pool = require('../../config/db');
const { hariIniWIB } = require('../../utils/tanggal');

// Kategori yang dipakai form frontend. Database tidak membatasi, jadi dijaga di sini.
const KATEGORI = ['listrik_air', 'gaji_staff', 'perbaikan', 'kebersihan', 'lain_lain'];

const tanggalValid = (t) => {
  if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const [y, m, d] = t.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const petakan = (r) => ({
  id: `EXP-${r.pengeluaran_id}`,
  payment_id: null,
  kategori: r.kategori,
  jenis_kas: 'pengeluaran',
  nominal: Number(r.jumlah),
  keterangan: r.keterangan || '',
  tanggal_transaksi: r.tanggal,
});

// POST /keuangan/pengeluaran  body: { kategori, nominal (atau jumlah), keterangan?, tanggal_transaksi? }
const catatPengeluaran = async (req, res) => {
  try {
    const b = req.body || {};
    const nominal = Number(b.nominal ?? b.jumlah);
    const keterangan = String(b.keterangan || '').trim();
    const tanggal = b.tanggal_transaksi ?? b.tanggal ?? hariIniWIB();

    if (!KATEGORI.includes(b.kategori)) {
      return res.status(400).json({ sukses: false, pesan: `Kategori harus salah satu dari: ${KATEGORI.join(', ')}` });
    }
    if (!Number.isFinite(nominal) || nominal <= 0 || nominal > 1e10) {
      return res.status(400).json({ sukses: false, pesan: 'Nominal harus berupa angka lebih dari 0' });
    }
    if (keterangan.length > 500) {
      return res.status(400).json({ sukses: false, pesan: 'Keterangan maksimal 500 karakter' });
    }
    if (!tanggalValid(tanggal)) {
      return res.status(400).json({ sukses: false, pesan: 'Tanggal harus berformat YYYY-MM-DD dan valid' });
    }
    if (tanggal > hariIniWIB()) {
      return res.status(400).json({ sukses: false, pesan: 'Tanggal pengeluaran tidak boleh di masa depan' });
    }

    const { rows } = await pool.query(
      `INSERT INTO pengeluaran (kategori, jumlah, tanggal, keterangan, dicatat_oleh)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING pengeluaran_id, kategori, jumlah, keterangan, to_char(tanggal, 'YYYY-MM-DD') AS tanggal`,
      [b.kategori, nominal, tanggal, keterangan || null, req.user.akun_id]
    );
    return res.status(201).json({ sukses: true, pesan: 'Pengeluaran berhasil dicatat', data: petakan(rows[0]) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// PATCH /keuangan/pengeluaran/:id/batalkan  body: { alasan }   (pemilik)
// Pengeluaran tidak dihapus: ditandai dibatalkan beserta alasan, dan tidak lagi dihitung di buku kas.
const batalkanPengeluaran = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const alasan = String((req.body || {}).alasan || '').trim();
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sukses: false, pesan: 'ID pengeluaran tidak valid' });
    }
    if (!alasan) return res.status(400).json({ sukses: false, pesan: 'Alasan pembatalan wajib diisi' });
    if (alasan.length > 500) return res.status(400).json({ sukses: false, pesan: 'Alasan maksimal 500 karakter' });

    // Satu perintah atomik: dua klik bersamaan tidak bisa membatalkan dua kali
    const { rows } = await pool.query(
      `UPDATE pengeluaran SET dibatalkan_pada = now(), dibatalkan_oleh = $2, alasan_pembatalan = $3
        WHERE pengeluaran_id = $1 AND dibatalkan_pada IS NULL
        RETURNING pengeluaran_id, kategori, jumlah, keterangan, to_char(tanggal, 'YYYY-MM-DD') AS tanggal`,
      [id, req.user.akun_id, alasan]
    );
    if (!rows[0]) {
      const ada = await pool.query('SELECT 1 FROM pengeluaran WHERE pengeluaran_id = $1', [id]);
      return ada.rows[0]
        ? res.status(409).json({ sukses: false, pesan: 'Pengeluaran ini sudah dibatalkan' })
        : res.status(404).json({ sukses: false, pesan: 'Pengeluaran tidak ditemukan' });
    }
    return res.json({ sukses: true, pesan: 'Pengeluaran dibatalkan', data: petakan(rows[0]) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { catatPengeluaran, batalkanPengeluaran };

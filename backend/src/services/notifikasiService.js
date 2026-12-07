// Menulis notifikasi ke tabel notifikasi milik tim (kolom: akun_id, judul, pesan, tipe, is_read, created_at, tautan).
// tipe harus salah satu yang diizinkan tabel (tagihan, laporan, pekerjaan, umum).
// `tautan` opsional berbentuk { pemilik: '/pemilik/verifikasi', penghuni: '/penghuni/tagihan' }:
// tiap penerima mendapat tautan sesuai rolenya, supaya klik di lonceng membuka halaman yang benar.
// `db` boleh pool atau client transaksi, sehingga notifikasi ikut batal kalau transaksinya batal.
// Mengembalikan jumlah notifikasi yang benar-benar dibuat (hanya untuk akun yang ada).

/**
 * Kirim notifikasi ke satu atau beberapa akun sekaligus ke tabel notifikasi.
 * @param {object} db - Pool atau client transaksi PostgreSQL.
 * @param {number[]} akunIds - Daftar ID akun penerima (otomatis dideduplikasi).
 * @param {object} data - Isi notifikasi ({ judul, pesan, tipe, tautan }).
 * @returns {Promise<number>} Jumlah notifikasi yang berhasil dimasukkan.
 */
const kirimNotifikasi = async (db, akunIds, { judul, pesan, tipe = 'umum', tautan = null }) => {
  const unik = [...new Set((akunIds || []).filter(Boolean))]; // satu akun, satu notifikasi per kejadian
  if (unik.length === 0) return 0;
  const hasil = await db.query(
    `INSERT INTO notifikasi (akun_id, judul, pesan, tipe, tautan)
     SELECT a.akun_id, $2, $3, $4, ($5::jsonb ->> a.role)
       FROM akun a
      WHERE a.akun_id = ANY($1::int[])`,
    [unik, judul, pesan, tipe, tautan ? JSON.stringify(tautan) : null]
  );
  return hasil.rowCount;
};

// Ambil daftar akun_id seluruh pemilik yang berstatus aktif.
const akunPemilik = async (db) => {
  const { rows } = await db.query("SELECT akun_id FROM akun WHERE role = 'pemilik' AND is_active = true");
  return rows.map((r) => r.akun_id);
};

// Ambil daftar akun_id semua penghuni yang sedang aktif di sebuah kamar (kamar berdua bisa lebih dari satu).
const akunPenghuniKamar = async (db, kamarId) => {
  const { rows } = await db.query(
    `SELECT DISTINCT pg.akun_id
       FROM hunian h
       JOIN penghuni pg ON pg.penghuni_id = h.penghuni_id
       JOIN akun a ON a.akun_id = pg.akun_id
      WHERE h.kamar_id = $1 AND h.status = 'aktif' AND a.is_active = true`,
    [kamarId]
  );
  return rows.map((r) => r.akun_id);
};

module.exports = { kirimNotifikasi, akunPemilik, akunPenghuniKamar };

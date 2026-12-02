// Menulis notifikasi ke tabel notifikasi (tipe harus salah satu: tagihan, laporan, pekerjaan, umum).
// `db` boleh pool atau client transaksi, sehingga notifikasi ikut batal kalau transaksinya batal.

const kirimNotifikasi = async (db, akunIds, { judul, pesan, tipe = 'umum' }) => {
  const unik = [...new Set(akunIds)]; // satu akun, satu notifikasi per kejadian
  if (unik.length === 0) return 0;
  await db.query(
    'INSERT INTO notifikasi (akun_id, judul, pesan, tipe) SELECT unnest($1::int[]), $2, $3, $4',
    [unik, judul, pesan, tipe]
  );
  return unik.length;
};

const akunPemilik = async (db) => {
  const { rows } = await db.query("SELECT akun_id FROM akun WHERE role = 'pemilik' AND is_active = true");
  return rows.map((r) => r.akun_id);
};

// Akun semua penghuni yang sedang aktif di sebuah kamar (kamar berdua = bisa lebih dari satu)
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

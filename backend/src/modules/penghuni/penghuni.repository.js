const pool = require('../../config/db');

/**
 * Mengambil daftar penghuni beserta informasi akun, hunian terakhir, kamar, dan jumlah tunggakan.
 * @param {'aktif'|'keluar'} status - Filter status hunian penghuni.
 * @returns {Promise<Array<Object>>} Daftar data penghuni sesuai filter status.
 */
const ambilDaftarPenghuni = async (status) => {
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
  return rows;
};

/**
 * Membuka koneksi client baru dari pool database untuk menjalankan transaksi.
 * @returns {Promise<import('pg').PoolClient>} Koneksi client PostgreSQL.
 */
const buatKoneksiTransaksi = () => pool.connect();

/**
 * Memeriksa apakah alamat email sudah terdaftar pada tabel akun.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {string} email - Alamat email (huruf kecil) yang akan diperiksa.
 * @returns {Promise<boolean>} True jika email sudah digunakan.
 */
const cekEmailTerdaftar = async (client, email) => {
  const { rows } = await client.query('SELECT 1 FROM akun WHERE LOWER(username) = $1', [email]);
  return Boolean(rows[0]);
};

/**
 * Mengambil data kamar sekaligus mengunci barisnya (FOR UPDATE) agar aman dari race condition.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number} kamarId - ID kamar yang akan dikunci.
 * @returns {Promise<Object|null>} Data kamar atau null jika tidak ditemukan.
 */
const kunciKamar = async (client, kamarId) => {
  const { rows } = await client.query(
    'SELECT kamar_id, nomor_kamar, tipe, ac, status FROM kamar WHERE kamar_id = $1 FOR UPDATE',
    [kamarId]
  );
  return rows[0] || null;
};

/**
 * Menghitung jumlah penghuni yang sedang aktif menempati suatu kamar.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number} kamarId - ID kamar yang diperiksa.
 * @returns {Promise<number>} Jumlah hunian aktif di kamar tersebut.
 */
const hitungPenghuniAktifKamar = async (client, kamarId) => {
  const { rows } = await client.query(
    "SELECT COUNT(*)::int AS jumlah FROM hunian WHERE kamar_id = $1 AND status = 'aktif'",
    [kamarId]
  );
  return rows[0].jumlah;
};

/**
 * Menyimpan akun baru dengan peran 'penghuni' ke tabel akun.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {Object} data - Data akun baru (email, hash password, nama, no_hp).
 * @returns {Promise<number>} ID akun yang baru dibuat.
 */
const buatAkunPenghuni = async (client, { email, hash, nama, no_hp }) => {
  const { rows } = await client.query(
    `INSERT INTO akun (username, password, nama, no_hp, role)
     VALUES ($1, $2, $3, $4, 'penghuni') RETURNING akun_id`,
    [email, hash, nama, no_hp || null]
  );
  return rows[0].akun_id;
};

/**
 * Menyimpan profil penghuni baru ke tabel penghuni.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {Object} data - Data profil penghuni terkait akunId.
 * @returns {Promise<number>} ID penghuni yang baru dibuat.
 */
const buatProfilPenghuni = async (client, { akunId, asal_instansi, alamat_asal, kontak_darurat_nama, kontak_darurat_hp }) => {
  const { rows } = await client.query(
    `INSERT INTO penghuni (akun_id, asal_instansi, alamat_asal, kontak_darurat_nama, kontak_darurat_hp)
     VALUES ($1, $2, $3, $4, $5) RETURNING penghuni_id`,
    [akunId, asal_instansi || null, alamat_asal || null, kontak_darurat_nama || null, kontak_darurat_hp || null]
  );
  return rows[0].penghuni_id;
};

/**
 * Membuat catatan hunian baru dengan status 'aktif' untuk penghuni di kamar tertentu.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {Object} data - Berisi penghuniId, kamarId, dan tanggalMasuk.
 * @returns {Promise<void>}
 */
const buatHunian = async (client, { penghuniId, kamarId, tanggalMasuk, durasiBayar = 1 }) => {
  await client.query(
    `INSERT INTO hunian (penghuni_id, kamar_id, tanggal_masuk, status, durasi_bayar_bulan)
     VALUES ($1, $2, $3, 'aktif', $4)`,
    [penghuniId, kamarId, tanggalMasuk, durasiBayar]
  );
};

/**
 * Mengubah status kamar menjadi 'terisi'.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number} kamarId - ID kamar yang akan diperbarui.
 * @returns {Promise<void>}
 */
const tandaiKamarTerisi = async (client, kamarId) => {
  await client.query("UPDATE kamar SET status = 'terisi' WHERE kamar_id = $1", [kamarId]);
};

/**
 * Mencari dan mengunci data hunian aktif milik penghuni untuk proses keluar kos,
 * sekaligus memeriksa apakah tanggal keluar lebih awal dari tanggal masuk.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number|string} penghuniId - ID penghuni.
 * @param {string} tanggalKeluar - Tanggal keluar berformat YYYY-MM-DD.
 * @returns {Promise<Object|null>} Data hunian aktif atau null jika tidak ada.
 */
const cariHunianAktifUntukKeluar = async (client, penghuniId, tanggalKeluar) => {
  const { rows } = await client.query(
    `SELECT h.hunian_id, h.kamar_id, pg.akun_id, a.nama,
            ($2::date < h.tanggal_masuk) AS sebelum_masuk
       FROM hunian h
       JOIN penghuni pg ON pg.penghuni_id = h.penghuni_id
       JOIN akun a ON a.akun_id = pg.akun_id
      WHERE h.penghuni_id = $1 AND h.status = 'aktif'
      FOR UPDATE OF h`,
    [penghuniId, tanggalKeluar]
  );
  return rows[0] || null;
};

/**
 * Mengubah status hunian menjadi 'selesai' dan mencatat tanggal keluar.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number} hunianId - ID hunian yang diakhiri.
 * @param {string} tanggalKeluar - Tanggal keluar berformat YYYY-MM-DD.
 * @returns {Promise<void>}
 */
const selesaikanHunian = async (client, hunianId, tanggalKeluar) => {
  await client.query(
    "UPDATE hunian SET status = 'selesai', tanggal_keluar = $2 WHERE hunian_id = $1",
    [hunianId, tanggalKeluar]
  );
};

/**
 * Menonaktifkan akun penghuni agar tidak dapat login lagi setelah keluar.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number} akunId - ID akun yang dinonaktifkan.
 * @returns {Promise<void>}
 */
const nonaktifkanAkun = async (client, akunId) => {
  await client.query('UPDATE akun SET is_active = FALSE WHERE akun_id = $1', [akunId]);
};

/**
 * Mengubah status kamar menjadi 'kosong' apabila sudah tidak ada lagi hunian aktif di dalamnya.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number} kamarId - ID kamar yang diperiksa.
 * @returns {Promise<void>}
 */
const kosongkanKamarJikaTidakAdaPenghuni = async (client, kamarId) => {
  await client.query(
    `UPDATE kamar SET status = 'kosong'
      WHERE kamar_id = $1 AND status = 'terisi'
        AND NOT EXISTS (SELECT 1 FROM hunian WHERE kamar_id = $1 AND status = 'aktif')`,
    [kamarId]
  );
};

/**
 * Menghitung jumlah tagihan yang belum lunas pada suatu hunian.
 * @param {import('pg').PoolClient} client - Koneksi transaksi database.
 * @param {number} hunianId - ID hunian yang diperiksa.
 * @returns {Promise<number>} Jumlah tagihan berstatus belum_bayar, sebagian, atau terlambat.
 */
const hitungTunggakanHunian = async (client, hunianId) => {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int AS jumlah FROM tagihan
      WHERE hunian_id = $1 AND status IN ('belum_bayar', 'sebagian', 'terlambat')`,
    [hunianId]
  );
  return rows[0].jumlah;
};

/**
 * Memperbarui password akun penghuni di database berdasarkan ID penghuni.
 * @param {number|string} penghuniId - ID penghuni.
 * @param {string} hash - Hash password baru hasil bcrypt.
 * @returns {Promise<Object|null>} Data nama, email, dan status aktif akun, atau null jika tidak ditemukan.
 */
const resetPasswordPenghuni = async (penghuniId, hash) => {
  const { rows } = await pool.query(
    `UPDATE akun a SET password = $2
       FROM penghuni pg
      WHERE pg.akun_id = a.akun_id AND pg.penghuni_id = $1
     RETURNING a.nama, a.username AS email, a.is_active`,
    [penghuniId, hash]
  );
  return rows[0] || null;
};

module.exports = {
  ambilDaftarPenghuni,
  buatKoneksiTransaksi,
  cekEmailTerdaftar,
  kunciKamar,
  hitungPenghuniAktifKamar,
  buatAkunPenghuni,
  buatProfilPenghuni,
  buatHunian,
  tandaiKamarTerisi,
  cariHunianAktifUntukKeluar,
  selesaikanHunian,
  nonaktifkanAkun,
  kosongkanKamarJikaTidakAdaPenghuni,
  hitungTunggakanHunian,
  resetPasswordPenghuni,
};

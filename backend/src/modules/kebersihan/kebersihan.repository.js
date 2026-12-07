const pool = require('../../config/db');
const { supabase, BUCKET_FOTO } = require('../../config/supabase');

const SQL_HARI_INI = "(now() AT TIME ZONE 'Asia/Jakarta')::date";

const SELECT_BARIS = `
  SELECT k.tanggal::text AS tanggal, k.area, k.petugas_id, a.nama AS nama_petugas,
         k.dicek_pada, k.foto, k.catatan
    FROM kontrol_kebersihan k
    LEFT JOIN akun a ON a.akun_id = k.petugas_id`;

/**
 * Mengambil tanggal hari ini dalam zona waktu Asia/Jakarta (WIB) dari database.
 * @returns {Promise<string>} Tanggal hari ini berformat YYYY-MM-DD.
 */
const ambilTanggalHariIni = async () => {
  const { rows } = await pool.query(`SELECT ${SQL_HARI_INI}::text AS tanggal`);
  return rows[0].tanggal;
};

/**
 * Menghasilkan daftar tanggal mundur dari hari ini sebanyak jumlahHari.
 * @param {number} jumlahHari - Jumlah hari yang ingin diambil.
 * @returns {Promise<string[]>} Array tanggal berformat YYYY-MM-DD urut dari terbaru.
 */
const ambilDaftarTanggal = async (jumlahHari) => {
  const { rows } = await pool.query(
    `SELECT d::date::text AS tanggal
       FROM generate_series(${SQL_HARI_INI} - ($1::int - 1), ${SQL_HARI_INI}, interval '1 day') d
      ORDER BY d DESC`,
    [jumlahHari]
  );
  return rows.map((r) => r.tanggal);
};

/**
 * Mengambil seluruh laporan kebersihan pada satu tanggal tertentu.
 * @param {string} tanggal - Tanggal target berformat YYYY-MM-DD.
 * @returns {Promise<Array<Object>>} Daftar baris laporan kebersihan beserta nama petugas.
 */
const ambilLaporanPadaTanggal = async (tanggal) => {
  const { rows } = await pool.query(`${SELECT_BARIS} WHERE k.tanggal = $1::date`, [tanggal]);
  return rows;
};

/**
 * Mengambil seluruh laporan kebersihan dalam rentang dua tanggal (inklusif).
 * @param {string} tanggalAwal - Batas tanggal awal berformat YYYY-MM-DD.
 * @param {string} tanggalAkhir - Batas tanggal akhir berformat YYYY-MM-DD.
 * @returns {Promise<Array<Object>>} Daftar baris laporan kebersihan urut tanggal terbaru.
 */
const ambilLaporanRentangTanggal = async (tanggalAwal, tanggalAkhir) => {
  const { rows } = await pool.query(
    `${SELECT_BARIS} WHERE k.tanggal BETWEEN $1::date AND $2::date ORDER BY k.tanggal DESC`,
    [tanggalAwal, tanggalAkhir]
  );
  return rows;
};

/**
 * Mencari URL foto laporan kebersihan yang sudah tersimpan untuk tanggal dan area tertentu.
 * @param {string} tanggal - Tanggal laporan berformat YYYY-MM-DD.
 * @param {string} kode - Kode area kebersihan.
 * @returns {Promise<{foto: string}|null>} Objek berisi URL foto jika ada, atau null.
 */
const cariFotoArea = async (tanggal, kode) => {
  const { rows } = await pool.query(
    'SELECT foto FROM kontrol_kebersihan WHERE tanggal = $1::date AND area = $2',
    [tanggal, kode]
  );
  return rows[0] || null;
};

/**
 * Menyimpan laporan kebersihan baru atau memperbarui laporan yang sudah ada pada tanggal dan area yang sama.
 * @param {Object} param - Data laporan kebersihan (tanggal, kode, petugasId, catatan, urlFoto).
 * @returns {Promise<void>}
 */
const simpanAtauPerbaruiArea = async ({ tanggal, kode, petugasId, catatan, urlFoto }) => {
  await pool.query(
    `INSERT INTO kontrol_kebersihan (tanggal, area, petugas_id, catatan, foto, dicek_pada)
     VALUES ($1::date, $2, $3, $4, $5, now())
     ON CONFLICT (tanggal, area) DO UPDATE
       SET petugas_id = EXCLUDED.petugas_id, catatan = EXCLUDED.catatan,
           foto = EXCLUDED.foto, dicek_pada = now()`,
    [tanggal, kode, petugasId, catatan || null, urlFoto]
  );
};

/**
 * Menghapus laporan kebersihan milik petugas tertentu pada tanggal dan area yang diberikan.
 * @param {string} tanggal - Tanggal laporan berformat YYYY-MM-DD.
 * @param {string} kode - Kode area kebersihan.
 * @param {number} petugasId - ID akun petugas yang membuat laporan.
 * @returns {Promise<{foto: string}|null>} Objek berisi URL foto dari baris yang terhapus, atau null jika tidak ditemukan.
 */
const hapusLaporanArea = async (tanggal, kode, petugasId) => {
  const { rows } = await pool.query(
    `DELETE FROM kontrol_kebersihan
      WHERE tanggal = $1::date AND area = $2 AND petugas_id = $3
      RETURNING foto`,
    [tanggal, kode, petugasId]
  );
  return rows[0] || null;
};

/**
 * Mengirim notifikasi ke semua akun pemilik aktif bahwa seluruh area kebersihan hari ini sudah selesai.
 * Hanya mengirim sekali per hari per pemilik (dicegah duplikasi dengan pengecekan tanggal hari ini).
 * @param {number} totalArea - Jumlah total area kebersihan yang dipantau.
 * @returns {Promise<void>}
 */
const kirimNotifikasiSelesaiPemilik = async (totalArea) => {
  await pool.query(
    `INSERT INTO notifikasi (akun_id, judul, pesan, tipe, tautan)
     SELECT a.akun_id, 'Kebersihan hari ini selesai', $1, 'umum', '/pemilik/kebersihan'
       FROM akun a
      WHERE a.role = 'pemilik' AND a.is_active
        AND NOT EXISTS (
          SELECT 1 FROM notifikasi n
           WHERE n.akun_id = a.akun_id AND n.judul = 'Kebersihan hari ini selesai'
             AND (n.created_at AT TIME ZONE 'Asia/Jakarta')::date = ${SQL_HARI_INI})`,
    [`Semua ${totalArea} area sudah dibersihkan dan difoto. Cek di menu Laporan Kebersihan.`]
  );
};

/**
 * Mengunggah file foto bukti kebersihan ke Supabase Storage dan mengembalikan URL publiknya.
 * @param {string} path - Lokasi path tujuan di dalam bucket storage.
 * @param {Buffer} buffer - Isi biner file foto.
 * @param {string} mimetype - Tipe MIME file foto (misalnya image/jpeg).
 * @returns {Promise<string>} URL publik foto yang berhasil diunggah.
 */
const unggahFotoStorage = async (path, buffer, mimetype) => {
  const { error } = await supabase.storage
    .from(BUCKET_FOTO)
    .upload(path, buffer, { contentType: mimetype, upsert: false });
  if (error) {
    throw new Error(`Upload foto kebersihan gagal: ${error.message}`);
  }
  const { data } = supabase.storage.from(BUCKET_FOTO).getPublicUrl(path);
  return data.publicUrl;
};

/**
 * Menghapus file foto dari Supabase Storage berdasarkan URL publiknya (gagal secara diam-diam jika tidak ditemukan).
 * @param {string} url - URL publik foto di Supabase Storage.
 * @returns {Promise<void>}
 */
const hapusFotoStorage = async (url) => {
  const penanda = `/object/public/${BUCKET_FOTO}/`;
  const i = (url || '').indexOf(penanda);
  const path = i >= 0 ? decodeURIComponent(url.slice(i + penanda.length)) : null;
  if (path) {
    await supabase.storage.from(BUCKET_FOTO).remove([path]).catch(() => {});
  }
};

module.exports = {
  ambilTanggalHariIni,
  ambilDaftarTanggal,
  ambilLaporanPadaTanggal,
  ambilLaporanRentangTanggal,
  cariFotoArea,
  simpanAtauPerbaruiArea,
  hapusLaporanArea,
  kirimNotifikasiSelesaiPemilik,
  unggahFotoStorage,
  hapusFotoStorage,
};

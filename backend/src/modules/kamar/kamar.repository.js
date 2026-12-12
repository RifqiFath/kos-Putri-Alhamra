const pool = require('../../config/db');

// Mengambil seluruh daftar kamar beserta daftar penghuni aktif dan jumlah laporan aktif per kamar.
// Tidak menerima parameter. Mengembalikan array objek data kamar yang diurutkan berdasarkan nomor_kamar.
const ambilDaftarKamar = async () => {
  const { rows } = await pool.query(
    `SELECT k.kamar_id, k.nomor_kamar, k.tipe, k.harga_bulanan, k.status, k.fasilitas,
            (to_jsonb(k) ->> 'lantai')::int AS lantai,
            COALESCE((
              SELECT json_agg(json_build_object(
                       'penghuni_id', pg.penghuni_id,
                       'nama', a.nama,
                       'no_hp', a.no_hp,
                       'asal_instansi', pg.asal_instansi,
                       'kontak_darurat_nama', pg.kontak_darurat_nama,
                       'kontak_darurat_hp', pg.kontak_darurat_hp,
                       'tanggal_masuk', h.tanggal_masuk
                     ) ORDER BY h.tanggal_masuk)
                FROM hunian h
                JOIN penghuni pg ON pg.penghuni_id = h.penghuni_id
                JOIN akun a ON a.akun_id = pg.akun_id
               WHERE h.kamar_id = k.kamar_id AND h.status = 'aktif'
            ), '[]'::json) AS penghuni,
            (SELECT COUNT(*)::int FROM laporan l
              WHERE l.kamar_id = k.kamar_id AND l.status IN ('menunggu', 'diproses')) AS laporan_aktif
       FROM kamar k
      ORDER BY k.nomor_kamar`
  );
  return rows;
};

// Mengambil ringkasan non-PII kamar yang berstatus kosong/tersedia beserta total kamar keseluruhan untuk konteks real-time chatbot RAG.
// Tidak menerima parameter. Mengembalikan objek { total_kamar, kamar_tersedia }.
const ambilRingkasanKamarTersedia = async () => {
  const [resTotal, resTersedia] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS total_kamar FROM kamar'),
    pool.query(
      `SELECT k.nomor_kamar, k.tipe, k.harga_bulanan,
              (to_jsonb(k) ->> 'lantai')::int AS lantai,
              COALESCE((to_jsonb(k) ->> 'ac')::boolean, false) AS ac,
              k.status
         FROM kamar k
        WHERE LOWER(k.status) IN ('kosong', 'tersedia')
        ORDER BY k.nomor_kamar`
    ),
  ]);
  return {
    total_kamar: Number(resTotal.rows[0]?.total_kamar || 0),
    kamar_tersedia: resTersedia.rows,
  };
};

module.exports = { ambilDaftarKamar, ambilRingkasanKamarTersedia };

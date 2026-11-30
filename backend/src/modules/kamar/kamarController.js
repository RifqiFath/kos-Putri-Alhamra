const pool = require("../../config/db");

const daftarKamar = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT k.kamar_id, k.nomor_kamar, k.tipe, k.harga_bulanan, k.status, k.fasilitas,
              (to_jsonb(k) ->> 'lantai')::int AS lantai,  -- kolom lantai opsional (dari 002_tambahan_kolom.sql)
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
        ORDER BY k.nomor_kamar`,
    );

    return res.json({
      sukses: true,
      pesan: "Data kamar berhasil dimuat",
      data: rows,
    });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ sukses: false, pesan: "Terjadi kesalahan pada server" });
  }
};

module.exports = { daftarKamar };

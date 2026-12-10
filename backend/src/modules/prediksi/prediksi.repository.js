const pool = require('../../config/db');

/**
 * Mengambil seluruh penghuni dengan hunian berstatus 'aktif' beserta agregasi fitur
 * pembayaran, keterlambatan, laporan kerusakan, dan sisa kontrak untuk prediksi AI.
 * @returns {Promise<Array<Object>>} Daftar profil dan fitur penghuni aktif.
 */
const ambilFiturPenghuniAktif = async () => {
  const { rows } = await pool.query(
    `SELECT pg.penghuni_id,
            h.hunian_id,
            a.akun_id,
            a.nama,
            k.nomor_kamar,
            k.tipe AS tipe_kamar,
            COALESCE(k.harga_bulanan, 800000)::float AS harga_sewa,
            to_char(h.tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
            to_char(h.tanggal_keluar, 'YYYY-MM-DD') AS tanggal_keluar,
            CASE
              WHEN h.tanggal_masuk IS NULL THEN NULL
              ELSE GREATEST(FLOOR((CURRENT_DATE - h.tanggal_masuk) / 30.0), 0)::int
            END AS durasi_hunian,
            COALESCE(tb.telat_bayar, 0)::int AS telat_bayar,
            COALESCE(tb.rata_hari_telat, 0)::float AS rata_hari_telat,
            COALESCE(lp.total_keluhan, 0)::int AS total_keluhan,
            COALESCE(lp.rata_hari_penyelesaian, 0)::float AS rata_hari_penyelesaian,
            CASE
              WHEN h.tanggal_keluar IS NOT NULL THEN GREATEST((h.tanggal_keluar - CURRENT_DATE), 0)::int
              WHEN tb.jatuh_tempo_aktif_terakhir IS NOT NULL THEN GREATEST((tb.jatuh_tempo_aktif_terakhir - CURRENT_DATE), 0)::int
              WHEN h.tanggal_masuk IS NOT NULL THEN GREATEST(
                ((FLOOR(GREATEST((CURRENT_DATE - h.tanggal_masuk), 0) / 180.0)::int + 1) * 180)
                  - GREATEST((CURRENT_DATE - h.tanggal_masuk), 0),
                0
              )::int
              ELSE NULL
            END AS sisa_hari_kontrak,
            CASE
              WHEN h.tanggal_masuk IS NULL THEN 0
              ELSE GREATEST(FLOOR(GREATEST((CURRENT_DATE - h.tanggal_masuk), 0) / 180.0), 0)::int
            END AS jumlah_perpanjangan_sebelumnya
       FROM hunian h
       JOIN penghuni pg ON pg.penghuni_id = h.penghuni_id
       JOIN akun a ON a.akun_id = pg.akun_id
       JOIN kamar k ON k.kamar_id = h.kamar_id
       LEFT JOIN LATERAL (
         SELECT COUNT(*) FILTER (
                  WHERE t.status = 'terlambat'
                     OR (pb.tgl_bayar_diterima IS NOT NULL AND pb.tgl_bayar_diterima > t.jatuh_tempo)
                )::int AS telat_bayar,
                COALESCE(
                  ROUND(
                    AVG(
                      CASE
                        WHEN pb.tgl_bayar_diterima IS NOT NULL AND pb.tgl_bayar_diterima > t.jatuh_tempo
                          THEN (pb.tgl_bayar_diterima - t.jatuh_tempo)
                        WHEN t.status = 'terlambat'
                          THEN GREATEST((CURRENT_DATE - t.jatuh_tempo), 0)
                        ELSE NULL
                      END
                    )::numeric,
                    2
                  ),
                  0
                )::float AS rata_hari_telat,
                MAX(t.jatuh_tempo) FILTER (
                  WHERE t.status IN ('belum_bayar', 'sebagian', 'terlambat')
                ) AS jatuh_tempo_aktif_terakhir
           FROM tagihan t
           LEFT JOIN LATERAL (
             SELECT MAX(p.tanggal_bayar) AS tgl_bayar_diterima
               FROM pembayaran p
              WHERE p.tagihan_id = t.tagihan_id
                AND p.status = 'diterima'
           ) pb ON TRUE
          WHERE t.hunian_id = h.hunian_id
       ) tb ON TRUE
       LEFT JOIN LATERAL (
         SELECT COUNT(DISTINCT l.laporan_id)::int AS total_keluhan,
                COALESCE(
                  ROUND(
                    AVG(GREATEST((pk.tanggal_selesai - l.created_at::date), 0))
                      FILTER (WHERE pk.tanggal_selesai IS NOT NULL)::numeric,
                    2
                  ),
                  0
                )::float AS rata_hari_penyelesaian
           FROM laporan l
           LEFT JOIN pekerjaan pk ON pk.laporan_id = l.laporan_id
          WHERE l.pelapor_id = a.akun_id
       ) lp ON TRUE
      WHERE h.status = 'aktif'
      ORDER BY k.nomor_kamar, a.nama`
  );
  return rows;
};

module.exports = {
  ambilFiturPenghuniAktif,
};

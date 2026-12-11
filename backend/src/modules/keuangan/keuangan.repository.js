const pool = require('../../config/db');

/**
 * Mengambil seluruh data mentah buku kas gabungan dari pembayaran diterima (pemasukan)
 * dan pengeluaran yang tidak dibatalkan, diurutkan dari transaksi terbaru.
 * @returns {Promise<Array<Object>>} Daftar baris transaksi kas mentah.
 */
const ambilBukuKasMentah = async () => {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT 'PAY-' || p.pembayaran_id AS id, t.tagihan_id AS payment_id, 'sewa_kamar' AS kategori,
              'pemasukan' AS jenis_kas, p.jumlah AS nominal, NULL::text AS keterangan,
              to_char(COALESCE(p.diverifikasi_pada AT TIME ZONE 'Asia/Jakarta', p.tanggal_bayar::timestamp), 'YYYY-MM-DD') AS tanggal_transaksi,
              t.periode, t.jumlah_bulan, k.nomor_kamar, a.nama, NULL::int AS dicatat_oleh
         FROM pembayaran p
         JOIN tagihan t ON t.tagihan_id = p.tagihan_id
         JOIN hunian h ON h.hunian_id = t.hunian_id
         JOIN kamar k ON k.kamar_id = h.kamar_id
         JOIN penghuni pg ON pg.penghuni_id = h.penghuni_id
         JOIN akun a ON a.akun_id = pg.akun_id
        WHERE p.status = 'diterima'
       UNION ALL
       SELECT 'EXP-' || e.pengeluaran_id, NULL::int, e.kategori, 'pengeluaran', e.jumlah,
              COALESCE(e.keterangan, ''), to_char(e.tanggal, 'YYYY-MM-DD'), NULL, NULL, NULL, NULL, e.dicatat_oleh
         FROM pengeluaran e
        WHERE e.dibatalkan_pada IS NULL
     ) x
     ORDER BY tanggal_transaksi DESC, id DESC`
  );
  return rows;
};

/**
 * Mengambil daftar tagihan aktif pada periode berjalan beserta seluruh tagihan yang belum lunas
 * untuk kebutuhan perhitungan ringkasan status pembayaran kamar.
 * @param {string} periodeIni - Periode bulan berjalan berformat YYYY-MM.
 * @returns {Promise<Array<Object>>} Daftar baris tagihan dengan sisa nominal dan status pembayaran terakhir.
 */
const ambilTagihanPeriodeUntukRingkasan = async (periodeIni) => {
  const { rows } = await pool.query(
    `SELECT t.jumlah, t.status, t.jatuh_tempo::text AS jatuh_tempo, h.kamar_id,
            GREATEST(t.jumlah - COALESCE((SELECT SUM(p.jumlah) FROM pembayaran p
                                           WHERE p.tagihan_id = t.tagihan_id AND p.status = 'diterima'), 0), 0) AS sisa,
            lp.status AS status_pembayaran
       FROM tagihan t
       JOIN hunian h ON h.hunian_id = t.hunian_id
       LEFT JOIN LATERAL (SELECT status FROM pembayaran WHERE tagihan_id = t.tagihan_id
                           ORDER BY pembayaran_id DESC LIMIT 1) lp ON true
      WHERE (to_date(t.periode || '-01', 'YYYY-MM-DD') <= to_date($1 || '-01', 'YYYY-MM-DD')
             AND to_date(t.periode || '-01', 'YYYY-MM-DD') + make_interval(months => t.jumlah_bulan::int)
                 > to_date($1 || '-01', 'YYYY-MM-DD'))
         OR t.status <> 'lunas'`,
    [periodeIni]
  );
  return rows;
};

module.exports = {
  ambilBukuKasMentah,
  ambilTagihanPeriodeUntukRingkasan,
};

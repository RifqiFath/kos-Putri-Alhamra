const pool = require('../../config/db');
const { statusUI } = require('../../services/tagihanService');
const { hariIniWIB, labelPeriode } = require('../../utils/tanggal');
const { rekapBulanan, bandingkanBulan } = require('../../services/rekapBulananService');

const ambilBukuKas = async () => {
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
  return rows.map((r) => ({
    id: r.id,
    payment_id: r.payment_id,
    kategori: r.kategori,
    jenis_kas: r.jenis_kas,
    nominal: Number(r.nominal),
    keterangan: r.jenis_kas === 'pemasukan'
      ? `Pelunasan sewa kamar ${r.nomor_kamar} (${r.nama}) - ${labelPeriode(r.periode, r.jumlah_bulan)}`
      : r.keterangan,
    tanggal_transaksi: r.tanggal_transaksi,
    dicatat_oleh: r.dicatat_oleh,
  }));
};

// GET /keuangan/transaksi?jenis_kas=pemasukan&kategori=sewa_kamar
const daftarTransaksi = async (req, res) => {
  try {
    const { jenis_kas: jenis, kategori } = req.query;
    if (jenis && jenis !== 'pemasukan' && jenis !== 'pengeluaran') {
      return res.status(400).json({ sukses: false, pesan: 'jenis_kas harus pemasukan atau pengeluaran' });
    }
    let data = await ambilBukuKas();
    // Penjaga hanya melihat pengeluaran yang ia catat sendiri (bukan gaji, utilitas, atau catatan pemilik)
    if (req.user.role === 'penjaga') {
      data = data.filter((t) => t.jenis_kas === 'pengeluaran' && t.dicatat_oleh === req.user.akun_id);
    }
    if (jenis) data = data.filter((t) => t.jenis_kas === jenis);
    if (kategori) data = data.filter((t) => t.kategori === kategori);
    return res.json({ sukses: true, pesan: 'Buku kas berhasil dimuat', data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// GET /keuangan/ringkasan  (pemilik)
const ringkasan = async (req, res) => {
  try {
    const periodeIni = hariIniWIB().slice(0, 7);
    const kas = await ambilBukuKas();
    const totalPemasukan = kas.filter((t) => t.jenis_kas === 'pemasukan').reduce((a, t) => a + t.nominal, 0);
    const totalPengeluaran = kas.filter((t) => t.jenis_kas === 'pengeluaran').reduce((a, t) => a + t.nominal, 0);

    const hariIni = hariIniWIB();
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
    const tagihan = rows.map((r) => ({
      nominal: Number(r.jumlah),
      sisa: Number(r.sisa),
      kamarId: r.kamar_id,
      jatuhTempo: r.jatuh_tempo,
      status: statusUI(r.status, r.status_pembayaran),
    }));
    const kamarLunas = tagihan.filter((t) => t.status === 'lunas').length;
    const kamarMenunggu = tagihan.filter((t) => t.status === 'menunggu_verifikasi').length;

    // Tunggakan = belum lunas, JATUH TEMPO SUDAH LEWAT (tepat hari ini belum terlambat, sama seperti job pengingat),
    // dan bukti bayarnya tidak sedang menunggu verifikasi. Dasarnya tanggal jatuh tempo, bukan kolom status,
    // supaya tetap benar walau job penanda "terlambat" belum jalan. Nominal = sisa yang belum dibayar.
    const belumLunas = tagihan.filter((t) => t.status === 'belum_bayar' || t.status === 'ditolak');
    const menunggak = belumLunas.filter((t) => t.jatuhTempo < hariIni);
    const belumJatuhTempo = belumLunas.filter((t) => t.jatuhTempo >= hariIni);
    const jumlahKamar = (daftar) => new Set(daftar.map((t) => t.kamarId)).size;
    const jumlahSisa = (daftar) => daftar.reduce((a, t) => a + t.sisa, 0);

    return res.json({
      sukses: true,
      pesan: 'Ringkasan keuangan berhasil dimuat',
      data: {
        total_pemasukan: totalPemasukan,
        total_pengeluaran: totalPengeluaran,
        saldo_bersih: totalPemasukan - totalPengeluaran,
        total_tagihan_kamar: tagihan.length,
        kamar_lunas: kamarLunas,
        kamar_menunggu: kamarMenunggu,
        kamar_menunggak: jumlahKamar(menunggak),
        tagihan_menunggak: menunggak.length,
        nominal_menunggak: jumlahSisa(menunggak),
        kamar_belum_jatuh_tempo: jumlahKamar(belumJatuhTempo),
        tagihan_belum_jatuh_tempo: belumJatuhTempo.length,
        nominal_belum_jatuh_tempo: jumlahSisa(belumJatuhTempo),
        persentase_pelunasan: tagihan.length ? Math.round((kamarLunas / tagihan.length) * 100) : 0,
        // Perbandingan bulan ini dengan bulan lalu (dasar: tanggal kas, lihat rekapBulananService)
        ...bandingkanBulan(kas, hariIniWIB()),
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// GET /keuangan/tren?bulan=12  (pemilik) -> pemasukan & pengeluaran per bulan untuk grafik
const tren = async (req, res) => {
  try {
    const jumlahBulan = req.valid?.query?.bulan ?? 12;
    const periodeIni = hariIniWIB().slice(0, 7);
    const kas = await ambilBukuKas();
    return res.json({
      sukses: true,
      pesan: 'Tren keuangan berhasil dimuat',
      data: { periode_ini: periodeIni, jumlah_bulan: jumlahBulan, bulan: rekapBulanan(kas, periodeIni, jumlahBulan) },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { daftarTransaksi, ringkasan, tren };

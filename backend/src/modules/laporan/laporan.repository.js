const pool = require('../../config/db');
const { supabase, BUCKET_FOTO } = require('../../config/supabase');

// Jalankan fungsi callback di dalam satu transaksi database; batalkan semua perubahan (rollback) jika terjadi error
const dalamTransaksi = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const hasil = await fn(client);
    await client.query('COMMIT');
    return hasil;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

// Kolom yang dikirim ke frontend untuk daftar & detail laporan
const SELECT_LAPORAN = `
  SELECT l.laporan_id, l.pelapor_id, l.kamar_id, l.judul, l.deskripsi, l.lokasi_detail,
         l.kategori, l.prioritas, l.status, l.created_at, l.updated_at, l.perlu_ditinjau,
         l.hasil_diterima_pada,
         a.nama AS nama_pelapor, k.nomor_kamar,
         (SELECT f.url FROM foto f
           WHERE f.laporan_id = l.laporan_id AND f.jenis = 'kerusakan'
           ORDER BY f.foto_id LIMIT 1) AS foto_kerusakan,
         (SELECT f.url FROM foto f
           WHERE f.laporan_id = l.laporan_id AND f.jenis = 'proses'
           ORDER BY f.foto_id DESC LIMIT 1) AS foto_proses,
         (SELECT f.url FROM foto f
           WHERE f.laporan_id = l.laporan_id AND f.jenis = 'hasil_perbaikan'
           ORDER BY f.foto_id DESC LIMIT 1) AS foto_hasil_perbaikan,
         ai.confidence, ai.kategori_prediksi AS kategori_ai, ai.prioritas_prediksi AS prioritas_ai,
         ai.versi_model,
         (SELECT r.catatan FROM riwayat_laporan r
           WHERE r.laporan_id = l.laporan_id AND r.aksi IN ('ditolak', 'dibatalkan')
           ORDER BY r.created_at DESC, r.riwayat_id DESC LIMIT 1) AS alasan_penutupan,
         EXISTS (SELECT 1 FROM riwayat_laporan r
                  WHERE r.laporan_id = l.laporan_id AND r.aksi = 'kategori_dikoreksi') AS kategori_dikoreksi,
         p.catatan AS catatan_teknisi,
         p.status AS status_pekerjaan,
         p.penjaga_id,
         pj.nama AS nama_penjaga,
         (SELECT SUM(pg.jumlah) FROM pengeluaran pg
           WHERE pg.pekerjaan_id = p.pekerjaan_id) AS biaya_realisasi
    FROM laporan l
    JOIN akun a ON a.akun_id = l.pelapor_id
    LEFT JOIN kamar k ON k.kamar_id = l.kamar_id
    LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
    LEFT JOIN akun pj ON pj.akun_id = p.penjaga_id
    LEFT JOIN LATERAL (
      SELECT rk.confidence, rk.kategori_prediksi, rk.prioritas_prediksi, rk.versi_model
        FROM riwayat_klasifikasi rk
       WHERE rk.laporan_id = l.laporan_id
       ORDER BY rk.klasifikasi_id DESC LIMIT 1
    ) ai ON TRUE`;

// Ambil satu data lengkap laporan beserta relasinya berdasarkan laporan_id; kembalikan null jika tidak ditemukan
const ambilSatu = async (db, id) => (await db.query(`${SELECT_LAPORAN} WHERE l.laporan_id = $1`, [id])).rows[0] || null;

// Ambil daftar laporan dengan filter opsional pelaporId dan status, diurutkan dari yang terbaru
const ambilDaftarLaporan = async (pelaporId, status) => {
  const { rows } = await pool.query(
    `${SELECT_LAPORAN}
      WHERE ($1::int IS NULL OR l.pelapor_id = $1)
        AND ($2::varchar IS NULL OR l.status = $2)
      ORDER BY l.created_at DESC`,
    [pelaporId, status]
  );
  return rows;
};

// Ambil seluruh foto (kerusakan, proses, hasil_perbaikan) milik laporan tertentu secara berurutan
const ambilFotoLaporan = async (id) => {
  const { rows } = await pool.query(
    'SELECT foto_id, url, jenis, created_at FROM foto WHERE laporan_id = $1 ORDER BY foto_id',
    [id]
  );
  return rows;
};

// Ambil seluruh riwayat perubahan status dan aksi pada laporan tertentu beserta nama & role pelakunya
const ambilRiwayatLaporan = async (id) => {
  const { rows } = await pool.query(
    `SELECT r.riwayat_id, r.aksi, r.catatan, r.created_at,
            a.nama AS oleh_nama, a.role AS oleh_role
       FROM riwayat_laporan r
       LEFT JOIN akun a ON a.akun_id = r.oleh_akun_id
      WHERE r.laporan_id = $1
      ORDER BY r.created_at, r.riwayat_id`,
    [id]
  );
  return rows;
};

// Catat satu entri aktivitas baru ke tabel riwayat_laporan
const catatRiwayat = (client, laporanId, aksi, akunId, catatan = null) => client.query(
  'INSERT INTO riwayat_laporan (laporan_id, aksi, oleh_akun_id, catatan) VALUES ($1, $2, $3, $4)',
  [laporanId, aksi, akunId, catatan]
);

/**
 * Kirim notifikasi ke beberapa akun sekaligus. Tautan dibuat sesuai role penerima.
 */
const kirimNotifikasi = async (client, penerima, judul, pesan, laporanId, tipe = 'laporan') => {
  const ids = [...new Set(penerima.filter(Boolean).map(Number))];
  if (!ids.length) return;
  await client.query(
    `INSERT INTO notifikasi (akun_id, judul, pesan, tipe, tautan)
     SELECT a.akun_id, $2, $3, $4,
            CASE a.role
              WHEN 'pemilik' THEN '/pemilik/perbaikan?laporan=' || $5
              WHEN 'penjaga' THEN '/penjaga/perbaikan?laporan=' || $5
              ELSE '/penghuni?laporan=' || $5
            END
       FROM akun a
      WHERE a.akun_id = ANY (string_to_array($1, ',')::int[]) AND a.is_active`,
    [ids.join(','), judul, pesan, tipe, String(laporanId)]
  );
};

// Ambil daftar akun_id seluruh pemilik yang aktif
const idPemilik = async (client) =>
  (await client.query("SELECT akun_id FROM akun WHERE role = 'pemilik' AND is_active")).rows.map((r) => r.akun_id);

// Ambil daftar akun_id seluruh penjaga yang aktif
const idPenjagaAktif = async (client) =>
  (await client.query("SELECT akun_id FROM akun WHERE role = 'penjaga' AND is_active")).rows.map((r) => r.akun_id);

// Ambil kamar_id yang sedang ditempati secara aktif oleh akun penghuni tertentu; kembalikan null jika tidak ada
const ambilKamarAktifPenghuni = async (client, akunId) => {
  const { rows } = await client.query(
    `SELECT h.kamar_id FROM hunian h
       JOIN penghuni p ON p.penghuni_id = h.penghuni_id
      WHERE p.akun_id = $1 AND h.status = 'aktif'
      ORDER BY h.tanggal_masuk DESC LIMIT 1`,
    [akunId]
  );
  return rows[0]?.kamar_id || null;
};

// Simpan data laporan kerusakan baru ke tabel laporan dan kembalikan laporan_id yang dibuat
const simpanLaporan = async (client, { pelaporId, kamarId, judul, deskripsi, lokasiDetail, kategori, prioritas, perluDitinjau }) => {
  const { rows } = await client.query(
    `INSERT INTO laporan (pelapor_id, kamar_id, judul, deskripsi, lokasi_detail, kategori, prioritas, perlu_ditinjau)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING laporan_id`,
    [pelaporId, kamarId, judul, deskripsi, lokasiDetail, kategori, prioritas, perluDitinjau]
  );
  return rows[0].laporan_id;
};

// Simpan hasil prediksi AI (kategori, prioritas, confidence, versi model) ke tabel riwayat_klasifikasi
const simpanRiwayatKlasifikasi = async (client, { laporanId, kategori, prioritas, confidence, versiModel }) => {
  await client.query(
    `INSERT INTO riwayat_klasifikasi
       (laporan_id, kategori_prediksi, prioritas_prediksi, confidence, versi_model)
     VALUES ($1, $2, $3, $4, $5)`,
    [laporanId, kategori, prioritas, confidence, versiModel]
  );
};

// Kunci baris laporan dengan FOR UPDATE beserta penjaga_id dari tabel pekerjaan terkait; kembalikan null jika tidak ada
const kunciLaporanDenganPekerjaan = async (client, id) => {
  const { rows } = await client.query(
    `SELECT l.*, p.penjaga_id
       FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
      WHERE l.laporan_id = $1 FOR UPDATE OF l`,
    [id]
  );
  return rows[0] || null;
};

// Kunci baris laporan untuk keperluan pembaruan kategori, prioritas, atau status tinjauan; kembalikan null jika tidak ada
const kunciLaporanKategori = async (client, id) => {
  const { rows } = await client.query(
    'SELECT kategori, prioritas, status, perlu_ditinjau FROM laporan WHERE laporan_id = $1 FOR UPDATE',
    [id]
  );
  return rows[0] || null;
};

// Kunci baris laporan dan ambil kolom dasar (laporan_id, judul, status, pelapor_id); kembalikan null jika tidak ada
const kunciLaporanDasar = async (client, id) => {
  const { rows } = await client.query(
    'SELECT laporan_id, judul, status, pelapor_id FROM laporan WHERE laporan_id = $1 FOR UPDATE',
    [id]
  );
  return rows[0] || null;
};

// Perbarui status laporan dan lepaskan flag perlu_ditinjau (menjadi FALSE)
const perbaruiStatusDanLepasTinjauan = async (client, id, status) => {
  await client.query('UPDATE laporan SET status = $1, perlu_ditinjau = FALSE WHERE laporan_id = $2', [status, id]);
};

// Buat baris pekerjaan baru berstatus 'dikerjakan' jika laporan belum memiliki entri pekerjaan
const buatPekerjaanJikaBelum = async (client, id, penjagaId, catatan) => {
  await client.query(
    `INSERT INTO pekerjaan (laporan_id, penjaga_id, catatan, status, tanggal_mulai)
     SELECT $1, $2, $3, 'dikerjakan', CURRENT_DATE
      WHERE NOT EXISTS (SELECT 1 FROM pekerjaan WHERE laporan_id = $1)`,
    [id, penjagaId, catatan]
  );
};

// Ubah status pekerjaan dari 'dijadwalkan' menjadi 'dikerjakan' dan isi tanggal_mulai serta catatan teknisi bila ada
const perbaruiPekerjaanMulai = async (client, id, catatan) => {
  await client.query(
    `UPDATE pekerjaan
        SET status = CASE WHEN status = 'dijadwalkan' THEN 'dikerjakan' ELSE status END,
            tanggal_mulai = COALESCE(tanggal_mulai, CURRENT_DATE),
            catatan = COALESCE($2, catatan)
      WHERE laporan_id = $1`,
    [id, catatan]
  );
};

// Tandai pekerjaan terkait laporan sebagai 'selesai' dengan tanggal_selesai hari ini dan kembalikan pekerjaan_id
const selesaikanPekerjaan = async (client, id) => {
  const { rows } = await client.query(
    `UPDATE pekerjaan SET status = 'selesai', tanggal_selesai = CURRENT_DATE
      WHERE laporan_id = $1 RETURNING pekerjaan_id`,
    [id]
  );
  return rows[0];
};

// Catat biaya realisasi perbaikan ke tabel pengeluaran dengan kategori 'perbaikan'
const catatPengeluaranPerbaikan = async (client, { pekerjaanId, keterangan, jumlah, dicatatOleh }) => {
  await client.query(
    `INSERT INTO pengeluaran (pekerjaan_id, kategori, keterangan, jumlah, tanggal, dicatat_oleh)
     VALUES ($1, 'perbaikan', $2, $3, CURRENT_DATE, $4)`,
    [pekerjaanId, keterangan, jumlah, dicatatOleh]
  );
};

// Tutup pekerjaan menjadi 'selesai' dengan tanggal_selesai hari ini (dipakai saat laporan ditolak)
const tutupPekerjaan = async (client, id) => {
  await client.query(
    "UPDATE pekerjaan SET status = 'selesai', tanggal_selesai = CURRENT_DATE WHERE laporan_id = $1",
    [id]
  );
};

// Periksa apakah laporan pernah mengalami koreksi kategori manual oleh pemilik/penjaga; kembalikan boolean
const cekSudahDikoreksi = async (client, id) => {
  const { rowCount } = await client.query(
    "SELECT 1 FROM riwayat_laporan WHERE laporan_id = $1 AND aksi = 'kategori_dikoreksi' LIMIT 1",
    [id]
  );
  return rowCount > 0;
};

// Perbarui detail laporan (judul, deskripsi, lokasi_detail, kategori, prioritas, perlu_ditinjau)
const perbaruiDetailLaporan = async (client, { id, judul, deskripsi, lokasiDetail, kategori, prioritas, perluDitinjau }) => {
  await client.query(
    `UPDATE laporan SET judul = $2, deskripsi = $3, lokasi_detail = $4, kategori = $5, prioritas = $6,
            perlu_ditinjau = $7
      WHERE laporan_id = $1`,
    [id, judul, deskripsi, lokasiDetail, kategori, prioritas, perluDitinjau]
  );
};

// Ubah status laporan menjadi 'dibatalkan' dan hapus jadwal pekerjaan yang masih berstatus 'dijadwalkan'
const batalkanLaporanDanHapusJadwal = async (client, id) => {
  await client.query("UPDATE laporan SET status = 'dibatalkan' WHERE laporan_id = $1", [id]);
  await client.query("DELETE FROM pekerjaan WHERE laporan_id = $1 AND status = 'dijadwalkan'", [id]);
};

// Perbarui kategori dan prioritas laporan secara manual serta lepas flag perlu_ditinjau
const perbaruiKategoriPrioritas = async (client, id, kategori, prioritas) => {
  await client.query(
    'UPDATE laporan SET kategori = $2, prioritas = $3, perlu_ditinjau = FALSE WHERE laporan_id = $1',
    [id, kategori, prioritas]
  );
};

// Lepaskan tanda perlu_ditinjau pada laporan setelah tebakan AI dikonfirmasi benar
const lepasTandaDitinjau = async (client, id) => {
  await client.query('UPDATE laporan SET perlu_ditinjau = FALSE WHERE laporan_id = $1', [id]);
};

// Catat konfirmasi penerimaan hasil perbaikan oleh pemilik (timestamp dan akun_id pemeriksa)
const terimaHasilPerbaikan = async (client, id, akunId) => {
  await client.query(
    'UPDATE laporan SET hasil_diterima_pada = now(), hasil_diterima_oleh = $2 WHERE laporan_id = $1',
    [id, akunId]
  );
};

// Kembalikan status laporan menjadi 'diproses' dan pekerjaan menjadi 'dikerjakan' untuk perbaikan ulang
const kembalikanUntukPerbaikanUlang = async (client, id) => {
  await client.query("UPDATE laporan SET status = 'diproses' WHERE laporan_id = $1", [id]);
  await client.query(
    "UPDATE pekerjaan SET status = 'dikerjakan', tanggal_selesai = NULL WHERE laporan_id = $1",
    [id]
  );
};

// Ambil agregasi jumlah laporan (total, selesai, berjalan, ditutup, perlu_ditinjau, rata-rata hari selesai) per kategori dengan filter bulan opsional
const ambilRingkasanPerKategori = async (bulan) => {
  const { rows } = await pool.query(
    `SELECT COALESCE(l.kategori, 'belum') AS kategori,
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE l.status = 'selesai')::int AS selesai,
            COUNT(*) FILTER (WHERE l.status IN ('menunggu', 'diproses'))::int AS berjalan,
            COUNT(*) FILTER (WHERE l.status IN ('ditolak', 'dibatalkan'))::int AS ditutup,
            COUNT(*) FILTER (WHERE l.perlu_ditinjau AND l.status <> 'dibatalkan')::int AS perlu_ditinjau,
            ROUND((AVG(EXTRACT(EPOCH FROM (s.waktu - l.created_at)) / 86400)
                   FILTER (WHERE l.status = 'selesai' AND s.waktu IS NOT NULL))::numeric, 1) AS rata_hari_selesai
       FROM laporan l
       LEFT JOIN LATERAL (
         SELECT MIN(r.created_at) AS waktu FROM riwayat_laporan r
          WHERE r.laporan_id = l.laporan_id AND r.aksi = 'selesai'
       ) s ON TRUE
      WHERE $1::int IS NULL OR l.created_at >= now() - make_interval(months => $1::int)
      GROUP BY 1`,
    [bulan]
  );
  return rows;
};

// Ambil daftar seluruh penjaga yang aktif beserta jumlah tugas perbaikan yang sedang berjalan
const ambilDaftarPenjaga = async () => {
  const { rows } = await pool.query(
    `SELECT a.akun_id, a.nama, a.no_hp,
            COUNT(p.pekerjaan_id) FILTER (WHERE p.status <> 'selesai')::int AS tugas_aktif
       FROM akun a
       LEFT JOIN pekerjaan p ON p.penjaga_id = a.akun_id
      WHERE a.role = 'penjaga' AND a.is_active = TRUE
      GROUP BY a.akun_id
      ORDER BY a.nama`
  );
  return rows;
};

// Ambil data penjaga aktif berdasarkan akun_id; kembalikan null jika tidak ditemukan atau tidak aktif
const ambilPenjagaAktifById = async (client, penjagaId) => {
  const { rows } = await client.query(
    `SELECT akun_id, nama FROM akun
      WHERE akun_id = $1 AND role = 'penjaga' AND is_active = TRUE`,
    [penjagaId]
  );
  return rows[0] || null;
};

// Ambil data penjaga yang sedang ditugaskan pada pekerjaan milik laporan tertentu; kembalikan null jika belum ada
const ambilPenjagaDitugaskan = async (client, laporanId) => {
  const { rows } = await client.query(
    `SELECT p.pekerjaan_id, p.penjaga_id, a.nama FROM pekerjaan p
       JOIN akun a ON a.akun_id = p.penjaga_id WHERE p.laporan_id = $1`,
    [laporanId]
  );
  return rows[0] || null;
};

// Pindahkan penugasan pekerjaan ke penjaga lain berdasarkan laporan_id
const gantiPenjagaPekerjaan = async (client, laporanId, penjagaId) => {
  await client.query('UPDATE pekerjaan SET penjaga_id = $2 WHERE laporan_id = $1', [laporanId, penjagaId]);
};

// Buat entri pekerjaan baru berstatus 'dijadwalkan' untuk laporan dan penjaga tertentu
const buatPekerjaanDijadwalkan = async (client, laporanId, penjagaId) => {
  await client.query(
    "INSERT INTO pekerjaan (laporan_id, penjaga_id, status) VALUES ($1, $2, 'dijadwalkan')",
    [laporanId, penjagaId]
  );
};

// Ambil metadata laporan dan pekerjaan terkait untuk validasi izin unggah foto; kembalikan null jika laporan tidak ditemukan
const ambilLaporanUntukFoto = async (id) => {
  const { rows } = await pool.query(
    `SELECT l.laporan_id, l.pelapor_id, l.status, p.pekerjaan_id, p.penjaga_id
       FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
      WHERE l.laporan_id = $1`,
    [id]
  );
  return rows[0] || null;
};

// Unggah buffer foto ke bucket Supabase Storage dan kembalikan { error, publicUrl }
const unggahFotoStorage = async (path, buffer, contentType) => {
  const { error } = await supabase.storage
    .from(BUCKET_FOTO)
    .upload(path, buffer, { contentType, upsert: false });
  if (error) return { error, publicUrl: null };
  const { data } = supabase.storage.from(BUCKET_FOTO).getPublicUrl(path);
  return { error: null, publicUrl: data.publicUrl };
};

// Simpan metadata foto yang berhasil diunggah ke tabel foto dan kembalikan baris yang baru dibuat
const simpanFotoDb = async ({ laporanId, pekerjaanId, url, jenis }) => {
  const { rows } = await pool.query(
    `INSERT INTO foto (laporan_id, pekerjaan_id, url, jenis)
     VALUES ($1, $2, $3, $4)
     RETURNING foto_id, url, jenis, created_at`,
    [laporanId, pekerjaanId, url, jenis]
  );
  return rows[0];
};

module.exports = {
  pool,
  dalamTransaksi,
  ambilSatu,
  ambilDaftarLaporan,
  ambilFotoLaporan,
  ambilRiwayatLaporan,
  catatRiwayat,
  kirimNotifikasi,
  idPemilik,
  idPenjagaAktif,
  ambilKamarAktifPenghuni,
  simpanLaporan,
  simpanRiwayatKlasifikasi,
  kunciLaporanDenganPekerjaan,
  kunciLaporanKategori,
  kunciLaporanDasar,
  perbaruiStatusDanLepasTinjauan,
  buatPekerjaanJikaBelum,
  perbaruiPekerjaanMulai,
  selesaikanPekerjaan,
  catatPengeluaranPerbaikan,
  tutupPekerjaan,
  cekSudahDikoreksi,
  perbaruiDetailLaporan,
  batalkanLaporanDanHapusJadwal,
  perbaruiKategoriPrioritas,
  lepasTandaDitinjau,
  terimaHasilPerbaikan,
  kembalikanUntukPerbaikanUlang,
  ambilRingkasanPerKategori,
  ambilDaftarPenjaga,
  ambilPenjagaAktifById,
  ambilPenjagaDitugaskan,
  gantiPenjagaPekerjaan,
  buatPekerjaanDijadwalkan,
  ambilLaporanUntukFoto,
  unggahFotoStorage,
  simpanFotoDb,
};

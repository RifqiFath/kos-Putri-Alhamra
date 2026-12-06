const pool = require('../../config/db');
const { prediksiLaporan, cekStatusAI } = require('../../services/aiService');
const { supabase, BUCKET_FOTO } = require('../../config/supabase');

const STATUS_VALID = ['menunggu', 'diproses', 'selesai', 'ditolak', 'dibatalkan'];
const STATUS_TERKUNCI = ['selesai', 'ditolak', 'dibatalkan']; // sudah masuk riwayat
const PRIORITAS_VALID = ['rendah', 'sedang', 'tinggi', 'darurat'];
// Kategori yang disepakati tim (atap, plafon, dinding termasuk furnitur)
const KATEGORI_VALID = ['plumbing', 'listrik', 'furnitur', 'kebersihan', 'lainnya']; // 'lainnya' = Lain-lain (wifi, kunci, hama, dst.)

// Perubahan status yang boleh dilakukan penjaga
const TRANSISI_STATUS = {
  menunggu: ['diproses', 'selesai', 'ditolak'],
  diproses: ['diproses', 'selesai', 'ditolak'], // diproses -> diproses = memperbarui catatan
};

// Teks yang dikirim ke AI. Dipakai pratinjau & simpan supaya sama persis (kena cache, Gemini dipanggil sekali).
const teksLaporan = (judul, deskripsi) =>
  [judul, deskripsi].map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean).join('. ');

const galatServer = (res, err) => {
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// ---------------------------------------------------------------------------
// Pembantu: timeline & notifikasi (dipanggil di dalam transaksi yang sama)
// ---------------------------------------------------------------------------

const catatRiwayat = (client, laporanId, aksi, akunId, catatan = null) => client.query(
  `INSERT INTO riwayat_laporan (laporan_id, aksi, oleh_akun_id, catatan) VALUES ($1, $2, $3, $4)`,
  [laporanId, aksi, akunId, catatan]
);

/**
 * Kirim notifikasi ke beberapa akun sekaligus. Tautan dibuat sesuai role penerima,
 * jadi saat diklik langsung membuka laporan di halaman yang benar.
 * penerima: array akun_id (boleh berisi null / duplikat, dibersihkan di sini)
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

const idPemilik = async (client) =>
  (await client.query("SELECT akun_id FROM akun WHERE role = 'pemilik' AND is_active")).rows.map((r) => r.akun_id);

const idPenjagaAktif = async (client) =>
  (await client.query("SELECT akun_id FROM akun WHERE role = 'penjaga' AND is_active")).rows.map((r) => r.akun_id);

// ---------------------------------------------------------------------------
// Query dasar
// ---------------------------------------------------------------------------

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

const ambilSatu = async (db, id) => (await db.query(`${SELECT_LAPORAN} WHERE l.laporan_id = $1`, [id])).rows[0];

// ---------------------------------------------------------------------------
// Endpoint
// ---------------------------------------------------------------------------

// POST /api/v1/laporan/prediksi  body: { judul?, deskripsi }
// Pratinjau hasil AI saat penghuni mengetik. Tidak menyimpan apa pun.
const prediksiKategori = async (req, res) => {
  const { judul, deskripsi } = req.body;
  const teks = teksLaporan(judul, deskripsi);

  if (teks.length < 10) {
    return res.status(400).json({ sukses: false, pesan: 'Teks terlalu pendek untuk diklasifikasi' });
  }

  const hasilAI = await prediksiLaporan(teks);
  if (!hasilAI) {
    return res.status(503).json({ sukses: false, pesan: 'Layanan AI sedang tidak tersedia' });
  }
  return res.json({ sukses: true, pesan: 'Prediksi berhasil', data: hasilAI });
};

// GET /api/v1/laporan?status=menunggu
const daftarLaporan = async (req, res) => {
  try {
    // Penghuni hanya boleh melihat laporannya sendiri
    const pelaporId = req.user.role === 'penghuni' ? req.user.akun_id : null;
    const status = req.query.status || null;

    const { rows } = await pool.query(
      `${SELECT_LAPORAN}
        WHERE ($1::int IS NULL OR l.pelapor_id = $1)
          AND ($2::varchar IS NULL OR l.status = $2)
        ORDER BY l.created_at DESC`,
      [pelaporId, status]
    );

    return res.json({ sukses: true, pesan: 'Daftar laporan berhasil dimuat', data: rows });
  } catch (err) {
    return galatServer(res, err);
  }
};

// GET /api/v1/laporan/:id  -> detail + semua foto + timeline
const detailLaporan = async (req, res) => {
  try {
    const laporan = await ambilSatu(pool, req.params.id);

    if (!laporan) {
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (req.user.role === 'penghuni' && laporan.pelapor_id !== req.user.akun_id) {
      return res.status(403).json({ sukses: false, pesan: 'Kamu tidak punya akses ke laporan ini' });
    }

    const foto = await pool.query(
      'SELECT foto_id, url, jenis, created_at FROM foto WHERE laporan_id = $1 ORDER BY foto_id',
      [req.params.id]
    );
    const riwayat = await pool.query(
      `SELECT r.riwayat_id, r.aksi, r.catatan, r.created_at,
              a.nama AS oleh_nama, a.role AS oleh_role
         FROM riwayat_laporan r
         LEFT JOIN akun a ON a.akun_id = r.oleh_akun_id
        WHERE r.laporan_id = $1
        ORDER BY r.created_at, r.riwayat_id`,
      [req.params.id]
    );

    return res.json({
      sukses: true,
      pesan: 'Detail laporan berhasil dimuat',
      data: { ...laporan, foto: foto.rows, riwayat: riwayat.rows },
    });
  } catch (err) {
    return galatServer(res, err);
  }
};

// POST /api/v1/laporan
// body: { judul, deskripsi, lokasi_detail, kamar_id?, kategori?, prioritas? }
// kategori & prioritas dari browser hanya cadangan kalau layanan AI mati
const buatLaporan = async (req, res) => {
  const { judul, deskripsi, lokasi_detail, kategori, prioritas } = req.body;
  let { kamar_id } = req.body;

  if (!judul || judul.trim() === '') {
    return res.status(400).json({ sukses: false, pesan: 'Judul laporan wajib diisi' });
  }
  if (judul.length > 100) {
    return res.status(400).json({ sukses: false, pesan: 'Judul maksimal 100 karakter' });
  }
  if (prioritas && !PRIORITAS_VALID.includes(prioritas)) {
    return res.status(400).json({
      sukses: false,
      pesan: `Prioritas harus salah satu dari: ${PRIORITAS_VALID.join(', ')}`,
    });
  }

  // Klasifikasi oleh model AI. Kalau layanan AI mati, pakai nilai dari frontend (simulasi)
  const hasilAI = await prediksiLaporan(teksLaporan(judul, deskripsi));
  // Kalau AI menjawab tetapi kategorinya 'lainnya' (null), kategori dibiarkan kosong untuk dipilih pemilik.
  const kategoriFinal = hasilAI ? hasilAI.kategori : (kategori ? String(kategori).toLowerCase() : null);
  const prioritasFinal = hasilAI?.prioritas || (prioritas ? String(prioritas).toLowerCase() : null);
  // Hasil simulasi selalu perlu ditinjau; hasil AI mengikuti penilaian model.
  const perluDitinjau = hasilAI ? hasilAI.perlu_ditinjau : true;
  // Skor & label model hanya dipercaya dari layanan AI; kiriman browser selalu dicatat sebagai simulasi
  const confidenceFinal = hasilAI ? hasilAI.confidence : null;
  const versiFinal = hasilAI ? hasilAI.versi_model : 'simulasi-frontend';

  const client = await pool.connect();
  try {
    // Kalau penghuni tidak mengisi kamar_id, pakai kamar yang sedang ia tempati
    if (!kamar_id && req.user.role === 'penghuni') {
      const kamar = await client.query(
        `SELECT h.kamar_id FROM hunian h
           JOIN penghuni p ON p.penghuni_id = h.penghuni_id
          WHERE p.akun_id = $1 AND h.status = 'aktif'
          ORDER BY h.tanggal_masuk DESC LIMIT 1`,
        [req.user.akun_id]
      );
      kamar_id = kamar.rows[0]?.kamar_id || null;
    }

    await client.query('BEGIN');

    const { rows } = await client.query(
      `INSERT INTO laporan (pelapor_id, kamar_id, judul, deskripsi, lokasi_detail, kategori, prioritas, perlu_ditinjau)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING laporan_id`,
      [req.user.akun_id, kamar_id, judul.trim(), deskripsi || null, lokasi_detail || null,
        kategoriFinal, prioritasFinal, perluDitinjau]
    );
    const laporanId = rows[0].laporan_id;

    // Simpan hasil klasifikasi (versi_model menandai asalnya: model AI atau simulasi)
    if (hasilAI || kategoriFinal || prioritasFinal) {
      await client.query(
        `INSERT INTO riwayat_klasifikasi
           (laporan_id, kategori_prediksi, prioritas_prediksi, confidence, versi_model)
         VALUES ($1, $2, $3, $4, $5)`,
        [laporanId, kategoriFinal, prioritasFinal, confidenceFinal, versiFinal]
      );
    }

    await catatRiwayat(client, laporanId, 'dibuat', req.user.akun_id);

    // Pemilik selalu diberi tahu. Laporan darurat juga langsung ke semua penjaga aktif.
    const darurat = prioritasFinal === 'darurat';
    const penerima = [...await idPemilik(client), ...(darurat ? await idPenjagaAktif(client) : [])];
    await kirimNotifikasi(
      client,
      penerima.filter((id) => id !== req.user.akun_id),
      darurat ? 'Laporan DARURAT baru' : 'Laporan kerusakan baru',
      `#${laporanId} ${judul.trim()} (${kategoriFinal || 'kategori belum jelas'}, ${prioritasFinal || '-'})`
        + (perluDitinjau ? ' · perlu ditinjau' : ''),
      laporanId
    );

    await client.query('COMMIT');

    return res.status(201).json({
      sukses: true, pesan: 'Laporan berhasil dibuat', data: await ambilSatu(pool, laporanId),
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// PATCH /api/v1/laporan/:id/status  (penjaga)
// body: { status, catatan?, biaya_realisasi?, alasan? }   alasan WAJIB kalau status = 'ditolak'
const ubahStatusLaporan = async (req, res) => {
  const { id } = req.params;
  const { status, catatan, biaya_realisasi } = req.body;
  const alasan = typeof req.body.alasan === 'string' ? req.body.alasan.trim() : '';

  if (!['diproses', 'selesai', 'ditolak'].includes(status)) {
    return res.status(400).json({
      sukses: false,
      pesan: 'Status harus salah satu dari: diproses, selesai, ditolak',
    });
  }
  if (status === 'ditolak' && alasan.length < 5) {
    return res.status(400).json({
      sukses: false,
      pesan: 'Alasan penolakan wajib diisi (minimal 5 karakter) supaya penghuni tahu alasannya',
    });
  }
  if (alasan.length > 500) {
    return res.status(400).json({ sukses: false, pesan: 'Alasan maksimal 500 karakter' });
  }
  const biaya = biaya_realisasi ? Number(biaya_realisasi) : 0;
  if (Number.isNaN(biaya) || biaya < 0) {
    return res.status(400).json({ sukses: false, pesan: 'Biaya perbaikan tidak valid' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sekarang = await client.query(
      `SELECT l.status, l.judul, l.pelapor_id, p.penjaga_id
         FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
        WHERE l.laporan_id = $1 FOR UPDATE OF l`,
      [id]
    );
    const lap = sekarang.rows[0];
    if (!lap) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    // Laporan selesai / ditolak / dibatalkan sudah masuk riwayat dan dikunci
    if (STATUS_TERKUNCI.includes(lap.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false,
        pesan: `Laporan sudah ${lap.status} dan tersimpan di riwayat, tidak bisa diubah lagi`,
      });
    }
    // Sudah ditugaskan ke penjaga lain -> hanya penjaga itu yang boleh mengerjakan
    if (lap.penjaga_id && lap.penjaga_id !== req.user.akun_id) {
      await client.query('ROLLBACK');
      return res.status(403).json({
        sukses: false,
        pesan: 'Laporan ini ditugaskan ke penjaga lain. Minta pemilik memindahkan tugasnya kalau perlu.',
      });
    }
    if (!(TRANSISI_STATUS[lap.status] || []).includes(status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false,
        pesan: `Status tidak bisa diubah dari ${lap.status} ke ${status}`,
      });
    }

    // Begitu laporan mulai ditangani, kategori dianggap final -> tanda "perlu ditinjau" ikut dilepas
    await client.query(
      'UPDATE laporan SET status = $1, perlu_ditinjau = FALSE WHERE laporan_id = $2', [status, id]
    );

    if (status === 'diproses' || status === 'selesai') {
      // Belum ditugaskan pemilik -> penjaga yang mengubah status jadi pelaksananya
      await client.query(
        `INSERT INTO pekerjaan (laporan_id, penjaga_id, catatan, status, tanggal_mulai)
         SELECT $1, $2, $3, 'dikerjakan', CURRENT_DATE
          WHERE NOT EXISTS (SELECT 1 FROM pekerjaan WHERE laporan_id = $1)`,
        [id, req.user.akun_id, catatan || null]
      );
      // Sudah ditugaskan (status 'dijadwalkan') -> mulai dikerjakan
      await client.query(
        `UPDATE pekerjaan
            SET status = CASE WHEN status = 'dijadwalkan' THEN 'dikerjakan' ELSE status END,
                tanggal_mulai = COALESCE(tanggal_mulai, CURRENT_DATE),
                catatan = COALESCE($2, catatan)
          WHERE laporan_id = $1`,
        [id, catatan || null]
      );
    }

    if (status === 'selesai') {
      const pekerjaan = await client.query(
        `UPDATE pekerjaan SET status = 'selesai', tanggal_selesai = CURRENT_DATE
          WHERE laporan_id = $1 RETURNING pekerjaan_id`,
        [id]
      );
      // Catat biaya perbaikan sebagai pengeluaran
      if (biaya > 0) {
        await client.query(
          `INSERT INTO pengeluaran (pekerjaan_id, kategori, keterangan, jumlah, tanggal, dicatat_oleh)
           VALUES ($1, 'perbaikan', $2, $3, CURRENT_DATE, $4)`,
          [pekerjaan.rows[0].pekerjaan_id, `Biaya perbaikan laporan #${id}`, biaya, req.user.akun_id]
        );
      }
    }

    if (status === 'ditolak') {
      // Tugas yang sempat dijadwalkan ikut ditutup supaya tidak dihitung sebagai tugas aktif
      await client.query(
        "UPDATE pekerjaan SET status = 'selesai', tanggal_selesai = CURRENT_DATE WHERE laporan_id = $1",
        [id]
      );
    }

    // Timeline: memperbarui catatan saat masih diproses juga dicatat
    const hanyaCatatan = status === lap.status;
    if (!hanyaCatatan || catatan) {
      const isiCatatan = status === 'ditolak' ? alasan
        : [catatan, status === 'selesai' && biaya > 0 ? `Biaya Rp${biaya.toLocaleString('id-ID')}` : null]
          .filter(Boolean).join(' · ') || null;
      await catatRiwayat(client, id, status, req.user.akun_id, isiCatatan);
    }

    // Beri tahu pelapor (dan pemilik saat laporan ditutup)
    if (!hanyaCatatan) {
      const pesanPelapor = {
        diproses: `Laporan "${lap.judul}" sedang ditangani penjaga.`,
        selesai: `Perbaikan "${lap.judul}" sudah selesai. Cek foto hasilnya di riwayat laporan.`,
        ditolak: `Laporan "${lap.judul}" ditolak. Alasan: ${alasan}`,
      }[status];
      const judulNotif = { diproses: 'Laporan sedang diproses', selesai: 'Perbaikan selesai', ditolak: 'Laporan ditolak' }[status];
      await kirimNotifikasi(client, [lap.pelapor_id], judulNotif, pesanPelapor, id);
      if (status !== 'diproses') {
        await kirimNotifikasi(
          client, await idPemilik(client), judulNotif,
          `#${id} ${lap.judul}${status === 'ditolak' ? ` — alasan: ${alasan}` : ''}`, id
        );
      }
    }

    await client.query('COMMIT');

    return res.json({
      sukses: true,
      pesan: hanyaCatatan ? 'Catatan penanganan diperbarui' : `Status laporan diubah menjadi ${status}`,
      data: await ambilSatu(pool, id),
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// PATCH /api/v1/laporan/:id   (penghuni pelapor)  body: { judul?, deskripsi?, lokasi_detail? }
// Hanya selama laporan masih menunggu. Kalau teks berubah, AI mengklasifikasi ulang
// (kecuali kategori sudah dikoreksi manual oleh pemilik/penjaga).
const editLaporan = async (req, res) => {
  const { id } = req.params;
  const b = req.body;
  const judul = typeof b.judul === 'string' ? b.judul.trim() : undefined;

  if (judul !== undefined && (judul === '' || judul.length > 100)) {
    return res.status(400).json({ sukses: false, pesan: 'Judul wajib diisi dan maksimal 100 karakter' });
  }
  if (b.lokasi_detail !== undefined && String(b.lokasi_detail).length > 100) {
    return res.status(400).json({ sukses: false, pesan: 'Lokasi maksimal 100 karakter' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lama = (await client.query(
      `SELECT l.*, p.penjaga_id FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
        WHERE l.laporan_id = $1 FOR UPDATE OF l`,
      [id]
    )).rows[0];

    if (!lama) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (lama.pelapor_id !== req.user.akun_id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ sukses: false, pesan: 'Hanya pelapor yang bisa mengubah laporan ini' });
    }
    if (lama.status !== 'menunggu') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false, pesan: 'Laporan sudah ditangani, tidak bisa diubah lagi',
      });
    }

    const baru = {
      judul: judul ?? lama.judul,
      deskripsi: b.deskripsi !== undefined ? (String(b.deskripsi).trim() || null) : lama.deskripsi,
      lokasi_detail: b.lokasi_detail !== undefined ? (String(b.lokasi_detail).trim() || null) : lama.lokasi_detail,
    };
    const berubah = Object.keys(baru).filter((k) => (baru[k] || null) !== (lama[k] || null));
    if (!berubah.length) {
      await client.query('ROLLBACK');
      return res.json({ sukses: true, pesan: 'Tidak ada perubahan', data: await ambilSatu(pool, id) });
    }

    let { kategori, prioritas } = lama;
    let perluDitinjau = lama.perlu_ditinjau;
    const teksBerubah = berubah.includes('judul') || berubah.includes('deskripsi');
    const sudahDikoreksi = (await client.query(
      "SELECT 1 FROM riwayat_laporan WHERE laporan_id = $1 AND aksi = 'kategori_dikoreksi' LIMIT 1", [id]
    )).rowCount > 0;
    if (teksBerubah && !sudahDikoreksi) {
      const hasilAI = await prediksiLaporan(teksLaporan(baru.judul, baru.deskripsi));
      if (hasilAI) {
        ({ kategori, prioritas } = hasilAI);
        perluDitinjau = hasilAI.perlu_ditinjau;
        await client.query(
          `INSERT INTO riwayat_klasifikasi (laporan_id, kategori_prediksi, prioritas_prediksi, confidence, versi_model)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, hasilAI.kategori, hasilAI.prioritas, hasilAI.confidence, hasilAI.versi_model]
        );
      }
    }

    await client.query(
      `UPDATE laporan SET judul = $2, deskripsi = $3, lokasi_detail = $4, kategori = $5, prioritas = $6,
              perlu_ditinjau = $7
        WHERE laporan_id = $1`,
      [id, baru.judul, baru.deskripsi, baru.lokasi_detail, kategori, prioritas, perluDitinjau]
    );
    const namaKolom = { judul: 'judul', deskripsi: 'deskripsi', lokasi_detail: 'lokasi' };
    await catatRiwayat(client, id, 'diedit', req.user.akun_id,
      `Mengubah ${berubah.map((k) => namaKolom[k]).join(', ')}`);
    if (lama.penjaga_id) {
      await kirimNotifikasi(client, [lama.penjaga_id], 'Laporan diperbarui pelapor',
        `#${id} ${baru.judul}: pelapor mengubah ${berubah.map((k) => namaKolom[k]).join(', ')}`, id);
    }

    await client.query('COMMIT');
    return res.json({ sukses: true, pesan: 'Laporan berhasil diperbarui', data: await ambilSatu(pool, id) });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// PATCH /api/v1/laporan/:id/batal   (penghuni pelapor)  body: { alasan? }
// Hanya selama laporan masih menunggu (belum dikerjakan).
const batalkanLaporan = async (req, res) => {
  const { id } = req.params;
  const alasan = typeof req.body.alasan === 'string' ? req.body.alasan.trim().slice(0, 500) : '';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lap = (await client.query(
      `SELECT l.status, l.judul, l.pelapor_id, p.penjaga_id
         FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
        WHERE l.laporan_id = $1 FOR UPDATE OF l`,
      [id]
    )).rows[0];

    if (!lap) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (lap.pelapor_id !== req.user.akun_id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ sukses: false, pesan: 'Hanya pelapor yang bisa membatalkan laporan ini' });
    }
    if (lap.status !== 'menunggu') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false, pesan: `Laporan sudah ${lap.status}, tidak bisa dibatalkan`,
      });
    }

    await client.query("UPDATE laporan SET status = 'dibatalkan' WHERE laporan_id = $1", [id]);
    // Tugas yang sudah dijadwalkan (belum dikerjakan) dihapus supaya tidak jadi tugas aktif penjaga
    await client.query("DELETE FROM pekerjaan WHERE laporan_id = $1 AND status = 'dijadwalkan'", [id]);
    await catatRiwayat(client, id, 'dibatalkan', req.user.akun_id, alasan || null);
    await kirimNotifikasi(
      client, [...await idPemilik(client), lap.penjaga_id], 'Laporan dibatalkan pelapor',
      `#${id} ${lap.judul}${alasan ? ` — ${alasan}` : ''}`, id
    );

    await client.query('COMMIT');
    return res.json({ sukses: true, pesan: 'Laporan dibatalkan', data: await ambilSatu(pool, id) });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// PATCH /api/v1/laporan/:id/kategori   (pemilik, penjaga)
// body: { kategori, prioritas?, catatan? }  -> membetulkan tebakan AI.
// Prediksi AI tetap tersimpan di riwayat_klasifikasi, jadi bisa dibandingkan untuk evaluasi model.
const koreksiKategori = async (req, res) => {
  const { id } = req.params;
  const kategori = String(req.body.kategori || '').trim().toLowerCase();
  const prioritas = req.body.prioritas ? String(req.body.prioritas).trim().toLowerCase() : null;
  const catatan = typeof req.body.catatan === 'string' ? req.body.catatan.trim().slice(0, 300) : '';

  if (!KATEGORI_VALID.includes(kategori)) {
    return res.status(400).json({
      sukses: false, pesan: `Kategori harus salah satu dari: ${KATEGORI_VALID.join(', ')}`,
    });
  }
  if (prioritas && !PRIORITAS_VALID.includes(prioritas)) {
    return res.status(400).json({
      sukses: false, pesan: `Prioritas harus salah satu dari: ${PRIORITAS_VALID.join(', ')}`,
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lap = (await client.query(
      'SELECT kategori, prioritas, status FROM laporan WHERE laporan_id = $1 FOR UPDATE', [id]
    )).rows[0];
    if (!lap) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (lap.status !== 'menunggu') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false,
        pesan: 'Kategori hanya bisa dikoreksi sebelum laporan mulai ditangani (status menunggu)',
      });
    }

    const prioritasBaru = prioritas || lap.prioritas;
    if (kategori === lap.kategori && prioritasBaru === lap.prioritas) {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Kategori dan prioritas tidak berubah' });
    }

    await client.query(
      'UPDATE laporan SET kategori = $2, prioritas = $3, perlu_ditinjau = FALSE WHERE laporan_id = $1',
      [id, kategori, prioritasBaru]
    );
    const perubahan = [
      kategori !== lap.kategori ? `kategori ${lap.kategori || '-'} → ${kategori}` : null,
      prioritasBaru !== lap.prioritas ? `prioritas ${lap.prioritas || '-'} → ${prioritasBaru}` : null,
    ].filter(Boolean).join(', ');
    await catatRiwayat(client, id, 'kategori_dikoreksi', req.user.akun_id,
      catatan ? `${perubahan} (${catatan})` : perubahan);

    await client.query('COMMIT');
    return res.json({ sukses: true, pesan: `Dikoreksi: ${perubahan}`, data: await ambilSatu(pool, id) });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// PATCH /api/v1/laporan/:id/tinjau  (pemilik, penjaga)  body: { catatan? }
// Menyatakan tebakan AI sudah benar, jadi tanda "perlu ditinjau" dihapus.
// Kalau tebakannya salah, pakai PATCH /:id/kategori (koreksi) yang juga menghapus tanda ini.
const konfirmasiKategori = async (req, res) => {
  const { id } = req.params;
  const catatan = typeof req.body.catatan === 'string' ? req.body.catatan.trim().slice(0, 300) : '';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lap = (await client.query(
      'SELECT kategori, prioritas, status, perlu_ditinjau FROM laporan WHERE laporan_id = $1 FOR UPDATE', [id]
    )).rows[0];
    if (!lap) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (lap.status !== 'menunggu') {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Laporan sudah mulai ditangani, kategorinya sudah final' });
    }
    if (!lap.perlu_ditinjau) {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Laporan ini tidak sedang menunggu tinjauan' });
    }
    if (!lap.kategori || !lap.prioritas) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false, pesan: 'Kategori atau prioritas masih kosong. Pilih lewat tombol Koreksi Kategori.',
      });
    }

    await client.query('UPDATE laporan SET perlu_ditinjau = FALSE WHERE laporan_id = $1', [id]);
    const isi = `Tebakan AI dikonfirmasi: ${lap.kategori}, ${lap.prioritas}`;
    await catatRiwayat(client, id, 'ditinjau', req.user.akun_id, catatan ? `${isi} (${catatan})` : isi);

    await client.query('COMMIT');
    return res.json({ sukses: true, pesan: 'Kategori dikonfirmasi', data: await ambilSatu(pool, id) });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// PATCH /api/v1/laporan/:id/hasil  (pemilik)  body: { keputusan: 'terima' | 'ulang', catatan? }
// Pemilik memeriksa hasil perbaikan yang sudah ditandai selesai oleh penjaga.
//   terima : hasil diterima, tercatat waktunya (laporan tetap 'selesai')
//   ulang  : hasil belum sesuai, laporan kembali 'diproses' dan penjaga diberi tahu alasannya
const periksaHasil = async (req, res) => {
  const { id } = req.params;
  const { keputusan } = req.body;
  const catatan = typeof req.body.catatan === 'string' ? req.body.catatan.trim() : '';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lap = (await client.query(
      `SELECT l.judul, l.status, l.pelapor_id, l.hasil_diterima_pada, p.penjaga_id
         FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
        WHERE l.laporan_id = $1 FOR UPDATE OF l`, [id]
    )).rows[0];
    if (!lap) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (lap.status !== 'selesai') {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Hasil hanya bisa diperiksa setelah penjaga menandai laporan selesai' });
    }
    if (lap.hasil_diterima_pada) {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Hasil perbaikan ini sudah diterima sebelumnya' });
    }

    if (keputusan === 'terima') {
      await client.query(
        'UPDATE laporan SET hasil_diterima_pada = now(), hasil_diterima_oleh = $2 WHERE laporan_id = $1',
        [id, req.user.akun_id]
      );
      await catatRiwayat(client, id, 'hasil_diterima', req.user.akun_id, catatan || null);
      await kirimNotifikasi(client, [lap.penjaga_id], 'Hasil perbaikan diterima',
        `Pemilik menerima hasil perbaikan "${lap.judul}".`, id);
      await kirimNotifikasi(client, [lap.pelapor_id], 'Perbaikan dikonfirmasi pemilik',
        `Hasil perbaikan "${lap.judul}" sudah diperiksa dan diterima pemilik.`, id);
    } else {
      await client.query("UPDATE laporan SET status = 'diproses' WHERE laporan_id = $1", [id]);
      await client.query(
        "UPDATE pekerjaan SET status = 'dikerjakan', tanggal_selesai = NULL WHERE laporan_id = $1", [id]
      );
      await catatRiwayat(client, id, 'perbaikan_ulang', req.user.akun_id, catatan);
      await kirimNotifikasi(client, [lap.penjaga_id], 'Perbaikan perlu diulang',
        `"${lap.judul}" belum sesuai. Catatan pemilik: ${catatan}`, id);
      await kirimNotifikasi(client, [lap.pelapor_id], 'Perbaikan dilanjutkan',
        `Pemilik meminta "${lap.judul}" diperbaiki ulang. Penjaga akan menindaklanjuti.`, id);
    }

    await client.query('COMMIT');
    return res.json({
      sukses: true,
      pesan: keputusan === 'terima' ? 'Hasil perbaikan diterima' : 'Laporan dikembalikan ke penjaga untuk diperbaiki ulang',
      data: await ambilSatu(pool, id),
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// GET /api/v1/laporan/ringkasan?bulan=3|6|12  (pemilik, penjaga)
// Jumlah laporan per kategori, dipecah per status, untuk grafik. Tanpa ?bulan = seluruh data.
const URUTAN_KATEGORI = ['plumbing', 'listrik', 'furnitur', 'kebersihan', 'lainnya'];
const ringkasanLaporan = async (req, res) => {
  const bulan = req.query.bulan ? Number(req.query.bulan) : null;
  try {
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

    const urut = (k) => { const i = URUTAN_KATEGORI.indexOf(k); return i === -1 ? 99 : i; };
    const perKategori = rows
      .map((r) => ({ ...r, rata_hari_selesai: r.rata_hari_selesai === null ? null : Number(r.rata_hari_selesai) }))
      .sort((a, b) => urut(a.kategori) - urut(b.kategori));
    const jumlah = (kunci) => perKategori.reduce((a, r) => a + r[kunci], 0);

    return res.json({
      sukses: true,
      pesan: 'Ringkasan laporan berhasil dimuat',
      data: {
        periode_bulan: bulan,
        total: jumlah('total'),
        selesai: jumlah('selesai'),
        berjalan: jumlah('berjalan'),
        ditutup: jumlah('ditutup'),
        perlu_ditinjau: jumlah('perlu_ditinjau'),
        per_kategori: perKategori,
      },
    });
  } catch (err) {
    return galatServer(res, err);
  }
};

// GET /api/v1/laporan/penjaga  (pemilik) -> daftar penjaga + jumlah tugas yang belum selesai
const daftarPenjaga = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.akun_id, a.nama, a.no_hp,
              COUNT(p.pekerjaan_id) FILTER (WHERE p.status <> 'selesai')::int AS tugas_aktif
         FROM akun a
         LEFT JOIN pekerjaan p ON p.penjaga_id = a.akun_id
        WHERE a.role = 'penjaga' AND a.is_active = TRUE
        GROUP BY a.akun_id
        ORDER BY a.nama`
    );
    return res.json({ sukses: true, pesan: 'Daftar penjaga berhasil dimuat', data: rows });
  } catch (err) {
    return galatServer(res, err);
  }
};

// PATCH /api/v1/laporan/:id/tugaskan  (pemilik)  body: { penjaga_id }
const tugaskanPenjaga = async (req, res) => {
  const { id } = req.params;
  const penjagaId = Number(req.body.penjaga_id);

  if (!penjagaId) {
    return res.status(400).json({ sukses: false, pesan: 'Pilih penjaga yang akan ditugaskan' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const penjaga = await client.query(
      `SELECT akun_id, nama FROM akun
        WHERE akun_id = $1 AND role = 'penjaga' AND is_active = TRUE`,
      [penjagaId]
    );
    if (!penjaga.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: 'Penjaga tidak ditemukan atau tidak aktif' });
    }

    const laporan = await client.query(
      'SELECT laporan_id, judul, status, pelapor_id FROM laporan WHERE laporan_id = $1 FOR UPDATE',
      [id]
    );
    const lap = laporan.rows[0];
    if (!lap) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (STATUS_TERKUNCI.includes(lap.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false,
        pesan: `Laporan sudah ${lap.status}, tidak bisa ditugaskan lagi`,
      });
    }

    // Belum ada pekerjaan -> buat baru (dijadwalkan). Sudah ada -> ganti penjaganya.
    const ada = await client.query(
      `SELECT p.pekerjaan_id, p.penjaga_id, a.nama FROM pekerjaan p
         JOIN akun a ON a.akun_id = p.penjaga_id WHERE p.laporan_id = $1`,
      [id]
    );
    const lama = ada.rows[0];
    if (lama && lama.penjaga_id === penjagaId) {
      await client.query('ROLLBACK');
      return res.status(400).json({ sukses: false, pesan: `Laporan sudah ditugaskan ke ${penjaga.rows[0].nama}` });
    }
    if (lama) {
      await client.query('UPDATE pekerjaan SET penjaga_id = $2 WHERE laporan_id = $1', [id, penjagaId]);
    } else {
      await client.query(
        `INSERT INTO pekerjaan (laporan_id, penjaga_id, status) VALUES ($1, $2, 'dijadwalkan')`,
        [id, penjagaId]
      );
    }

    const nama = penjaga.rows[0].nama;
    await catatRiwayat(client, id, 'ditugaskan', req.user.akun_id,
      lama ? `Dipindahkan dari ${lama.nama} ke ${nama}` : `Ditugaskan ke ${nama}`);

    await kirimNotifikasi(client, [penjagaId], 'Tugas perbaikan baru',
      `Kamu ditugaskan menangani laporan #${id}: ${lap.judul}`, id, 'pekerjaan');
    if (lama) {
      await kirimNotifikasi(client, [lama.penjaga_id], 'Tugas dipindahkan',
        `Laporan #${id} ${lap.judul} dipindahkan ke ${nama}`, id, 'pekerjaan');
    }
    await kirimNotifikasi(client, [lap.pelapor_id], 'Laporan sudah ditugaskan',
      `Laporan "${lap.judul}" akan ditangani oleh ${nama}.`, id);

    await client.query('COMMIT');

    return res.json({
      sukses: true,
      pesan: lama ? `Tugas dipindahkan ke ${nama}` : `Laporan ditugaskan ke ${nama}`,
      data: await ambilSatu(pool, id),
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return galatServer(res, err);
  } finally {
    client.release();
  }
};

// POST /api/v1/laporan/:id/foto  (multipart/form-data)
// field "foto" = file gambar, field "jenis" = 'kerusakan' | 'proses' | 'hasil_perbaikan'
//   kerusakan       : kondisi awal (penghuni/pemilik/penjaga)
//   proses          : saat mulai dikerjakan (penjaga yang ditugaskan, opsional)
//   hasil_perbaikan : setelah selesai (penjaga yang ditugaskan)
const unggahFoto = async (req, res) => {
  const { id } = req.params;
  const jenis = req.body.jenis || 'kerusakan';

  if (!['kerusakan', 'proses', 'hasil_perbaikan'].includes(jenis)) {
    return res.status(400).json({
      sukses: false, pesan: "Jenis foto harus 'kerusakan', 'proses', atau 'hasil_perbaikan'",
    });
  }
  if (!req.file) {
    return res.status(400).json({ sukses: false, pesan: 'Foto wajib dilampirkan (field: foto)' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT l.laporan_id, l.pelapor_id, l.status, p.pekerjaan_id, p.penjaga_id
         FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
        WHERE l.laporan_id = $1`,
      [id]
    );
    const laporan = rows[0];
    if (!laporan) {
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (['ditolak', 'dibatalkan'].includes(laporan.status)) {
      return res.status(400).json({ sukses: false, pesan: `Laporan sudah ${laporan.status}` });
    }

    // Aturan akses
    if (req.user.role === 'penghuni') {
      if (laporan.pelapor_id !== req.user.akun_id) {
        return res.status(403).json({ sukses: false, pesan: 'Kamu tidak punya akses ke laporan ini' });
      }
      if (jenis !== 'kerusakan') {
        return res.status(403).json({ sukses: false, pesan: 'Foto pengerjaan & hasil perbaikan hanya untuk penjaga' });
      }
    }
    const fotoPekerjaan = jenis === 'proses' || jenis === 'hasil_perbaikan';
    if (req.user.role === 'penjaga' && fotoPekerjaan
        && laporan.penjaga_id && laporan.penjaga_id !== req.user.akun_id) {
      return res.status(403).json({ sukses: false, pesan: 'Laporan ini ditugaskan ke penjaga lain' });
    }
    if (fotoPekerjaan && !laporan.pekerjaan_id) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Ubah status laporan ke diproses dulu sebelum mengunggah foto pengerjaan',
      });
    }

    // Upload ke Supabase Storage: laporan/<id>/<jenis>-<waktu>.<ekstensi>
    const ekstensi = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[req.file.mimetype];
    const path = `laporan/${id}/${jenis}-${Date.now()}.${ekstensi}`;

    const { error: galatUpload } = await supabase.storage
      .from(BUCKET_FOTO)
      .upload(path, req.file.buffer, { contentType: req.file.mimetype, upsert: false });
    if (galatUpload) {
      console.error('Upload Supabase gagal:', galatUpload.message);
      return res.status(502).json({ sukses: false, pesan: 'Gagal mengunggah foto ke penyimpanan' });
    }

    const { data } = supabase.storage.from(BUCKET_FOTO).getPublicUrl(path);

    const foto = await pool.query(
      `INSERT INTO foto (laporan_id, pekerjaan_id, url, jenis)
       VALUES ($1, $2, $3, $4)
       RETURNING foto_id, url, jenis, created_at`,
      [id, fotoPekerjaan ? laporan.pekerjaan_id : null, data.publicUrl, jenis]
    );

    return res.status(201).json({ sukses: true, pesan: 'Foto berhasil diunggah', data: foto.rows[0] });
  } catch (err) {
    return galatServer(res, err);
  }
};

// GET /api/v1/laporan/ai/status   (pemilik) -> apakah layanan AI tersambung
const statusAI = async (req, res) => {
  const hasil = await cekStatusAI();
  return res.json({ sukses: true, pesan: hasil.pesan, data: hasil });
};

module.exports = {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan, prediksiKategori,
  editLaporan, batalkanLaporan, koreksiKategori, konfirmasiKategori,
  daftarPenjaga, tugaskanPenjaga, unggahFoto, statusAI, ringkasanLaporan, periksaHasil,
  KATEGORI_VALID, STATUS_VALID,
};

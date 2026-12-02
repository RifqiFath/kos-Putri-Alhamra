const pool = require('../../config/db');
const { prediksiLaporan } = require('../../services/aiService');
const { supabase, BUCKET_FOTO } = require('../../config/supabase');
const { kirimNotifikasi, akunPemilik } = require('../../services/notifikasiService');

const STATUS_VALID = ['menunggu', 'diproses', 'selesai', 'ditolak'];
const PRIORITAS_VALID = ['rendah', 'sedang', 'tinggi', 'darurat'];

// POST /api/v1/laporan/prediksi  body: { judul?, deskripsi }
// Pratinjau hasil AI saat penghuni mengetik. Tidak menyimpan apa pun.
const prediksiKategori = async (req, res) => {
  const { judul, deskripsi } = req.body;
  const teks = `${judul || ''}. ${deskripsi || ''}`.trim();

  if (teks.length < 10) {
    return res.status(400).json({ sukses: false, pesan: 'Teks terlalu pendek untuk diklasifikasi' });
  }

  const hasilAI = await prediksiLaporan(teks);
  if (!hasilAI) {
    return res.status(503).json({ sukses: false, pesan: 'Layanan AI sedang tidak tersedia' });
  }
  return res.json({ sukses: true, pesan: 'Prediksi berhasil', data: hasilAI });
};

// Kolom yang dikirim ke frontend untuk daftar & detail laporan
const SELECT_LAPORAN = `
  SELECT l.laporan_id, l.pelapor_id, l.kamar_id, l.judul, l.deskripsi, l.lokasi_detail,
         l.kategori, l.prioritas, l.status, l.created_at, l.updated_at,
         a.nama AS nama_pelapor, k.nomor_kamar,
         (SELECT f.url FROM foto f
           WHERE f.laporan_id = l.laporan_id AND f.jenis = 'kerusakan'
           ORDER BY f.foto_id LIMIT 1) AS foto_kerusakan,
         (SELECT f.url FROM foto f
           WHERE f.laporan_id = l.laporan_id AND f.jenis = 'hasil_perbaikan'
           ORDER BY f.foto_id DESC LIMIT 1) AS foto_hasil_perbaikan,
         (SELECT rk.confidence FROM riwayat_klasifikasi rk
           WHERE rk.laporan_id = l.laporan_id
           ORDER BY rk.klasifikasi_id DESC LIMIT 1) AS confidence,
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
    LEFT JOIN akun pj ON pj.akun_id = p.penjaga_id`;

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
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// GET /api/v1/laporan/:id
const detailLaporan = async (req, res) => {
  try {
    const { rows } = await pool.query(`${SELECT_LAPORAN} WHERE l.laporan_id = $1`, [req.params.id]);
    const laporan = rows[0];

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

    return res.json({
      sukses: true,
      pesan: 'Detail laporan berhasil dimuat',
      data: { ...laporan, foto: foto.rows },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// POST /api/v1/laporan
// body: { judul, deskripsi, lokasi_detail, kamar_id?, kategori?, prioritas?, confidence?, versi_model? }
const buatLaporan = async (req, res) => {
  const { judul, deskripsi, lokasi_detail, kategori, prioritas, confidence, versi_model } = req.body;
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
  const hasilAI = await prediksiLaporan(`${judul}. ${deskripsi || ''}`);
  const kategoriFinal = hasilAI?.kategori || kategori || null;
  const prioritasFinal = hasilAI?.prioritas || prioritas || null;
  const confidenceFinal = hasilAI?.confidence ?? confidence ?? null;
  const versiFinal = hasilAI?.versi_model || versi_model || 'simulasi-frontend';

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
      `INSERT INTO laporan (pelapor_id, kamar_id, judul, deskripsi, lokasi_detail, kategori, prioritas)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING laporan_id`,
      [req.user.akun_id, kamar_id, judul.trim(), deskripsi || null, lokasi_detail || null,
        kategoriFinal, prioritasFinal]
    );
    const laporanId = rows[0].laporan_id;

    // Simpan hasil klasifikasi (versi_model menandai asalnya: model AI atau simulasi)
    if (kategoriFinal || prioritasFinal) {
      await client.query(
        `INSERT INTO riwayat_klasifikasi
           (laporan_id, kategori_prediksi, prioritas_prediksi, confidence, versi_model)
         VALUES ($1, $2, $3, $4, $5)`,
        [laporanId, kategoriFinal, prioritasFinal, confidenceFinal, versiFinal]
      );
    }

    // Beri tahu pemilik ada laporan baru (ikut batal kalau transaksi batal)
    const pelapor = await client.query(
      `SELECT a.nama, k.nomor_kamar
         FROM akun a LEFT JOIN kamar k ON k.kamar_id = $2::int
        WHERE a.akun_id = $1`,
      [req.user.akun_id, kamar_id || null]
    );
    const infoPelapor = pelapor.rows[0] || {};
    await kirimNotifikasi(client, await akunPemilik(client), {
      judul: 'Laporan kerusakan baru',
      pesan: `${infoPelapor.nama || 'Penghuni'}${infoPelapor.nomor_kamar ? ` (kamar ${infoPelapor.nomor_kamar})` : ''} melaporkan: ${judul.trim()}`,
      tipe: 'laporan',
    });

    await client.query('COMMIT');

    const hasil = await pool.query(`${SELECT_LAPORAN} WHERE l.laporan_id = $1`, [laporanId]);
    return res.status(201).json({ sukses: true, pesan: 'Laporan berhasil dibuat', data: hasil.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  } finally {
    client.release();
  }
};

// PATCH /api/v1/laporan/:id/status  body: { status, catatan?, biaya_realisasi? }
const ubahStatusLaporan = async (req, res) => {
  const { id } = req.params;
  const { status, catatan, biaya_realisasi } = req.body;

  if (!STATUS_VALID.includes(status)) {
    return res.status(400).json({
      sukses: false,
      pesan: `Status harus salah satu dari: ${STATUS_VALID.join(', ')}`,
    });
  }
  const biaya = biaya_realisasi ? Number(biaya_realisasi) : 0;
  if (Number.isNaN(biaya) || biaya < 0) {
    return res.status(400).json({ sukses: false, pesan: 'Biaya perbaikan tidak valid' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sekarang = await client.query(
      'SELECT status, judul, pelapor_id FROM laporan WHERE laporan_id = $1 FOR UPDATE',
      [id]
    );
    if (!sekarang.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    // Laporan selesai / ditolak sudah masuk riwayat dan dikunci
    if (['selesai', 'ditolak'].includes(sekarang.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false,
        pesan: `Laporan sudah ${sekarang.rows[0].status} dan tersimpan di riwayat, tidak bisa diubah lagi`,
      });
    }

    await client.query('UPDATE laporan SET status = $1 WHERE laporan_id = $2', [status, id]);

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

    // Beri tahu pemilik dan pelapor kalau statusnya benar-benar berubah
    if (sekarang.rows[0].status !== status) {
      const frasa = {
        menunggu: 'kembali menunggu penanganan',
        diproses: 'sedang dikerjakan',
        selesai: 'sudah selesai ditangani',
        ditolak: 'ditolak',
      }[status];
      const aktor = await client.query('SELECT nama FROM akun WHERE akun_id = $1', [req.user.akun_id]);
      const namaPenjaga = aktor.rows[0]?.nama || 'Penjaga';
      const judulLaporan = sekarang.rows[0].judul;
      const pelaporId = sekarang.rows[0].pelapor_id;
      const pemilik = await akunPemilik(client);
      await kirimNotifikasi(client, pemilik.filter((a) => a !== pelaporId), {
        judul: `Laporan #${id} ${frasa}`,
        pesan: `${namaPenjaga} mengubah status "${judulLaporan}" menjadi ${status}.`,
        tipe: 'laporan',
      });
      await kirimNotifikasi(client, [pelaporId].filter((a) => a !== req.user.akun_id), {
        judul: `Laporan kamu ${frasa}`,
        pesan: `Laporan "${judulLaporan}" ${frasa}.`,
        tipe: 'laporan',
      });
    }

    await client.query('COMMIT');

    const hasil = await pool.query(`${SELECT_LAPORAN} WHERE l.laporan_id = $1`, [id]);
    return res.json({ sukses: true, pesan: `Status laporan diubah menjadi ${status}`, data: hasil.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  } finally {
    client.release();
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
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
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
    if (!laporan.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (['selesai', 'ditolak'].includes(laporan.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        sukses: false,
        pesan: `Laporan sudah ${laporan.rows[0].status}, tidak bisa ditugaskan lagi`,
      });
    }

    // Belum ada pekerjaan -> buat baru (dijadwalkan). Sudah ada -> ganti penjaganya.
    const ada = await client.query('SELECT pekerjaan_id, penjaga_id FROM pekerjaan WHERE laporan_id = $1', [id]);
    const penjagaLama = ada.rows[0]?.penjaga_id || null;
    if (ada.rows[0]) {
      await client.query('UPDATE pekerjaan SET penjaga_id = $2 WHERE laporan_id = $1', [id, penjagaId]);
    } else {
      await client.query(
        `INSERT INTO pekerjaan (laporan_id, penjaga_id, status) VALUES ($1, $2, 'dijadwalkan')`,
        [id, penjagaId]
      );
    }

    // Beri tahu penjaga baru, penjaga lama (kalau dialihkan), dan pelapor.
    // Kalau pemilik menugaskan penjaga yang sama lagi, tidak ada notifikasi ganda.
    if (penjagaLama !== penjagaId) {
      await kirimNotifikasi(client, [penjagaId], {
        judul: 'Tugas perbaikan baru',
        pesan: `Kamu ditugaskan menangani laporan #${id}: ${laporan.rows[0].judul}`,
        tipe: 'pekerjaan',
      });
      if (penjagaLama) {
        await kirimNotifikasi(client, [penjagaLama], {
          judul: 'Tugas dialihkan',
          pesan: `Laporan #${id}: ${laporan.rows[0].judul} dialihkan ke penjaga lain.`,
          tipe: 'pekerjaan',
        });
      }
      await kirimNotifikasi(client, [laporan.rows[0].pelapor_id].filter((a) => a !== penjagaId), {
        judul: 'Laporan kamu sedang ditindaklanjuti',
        pesan: `Laporan "${laporan.rows[0].judul}" sudah ditugaskan ke ${penjaga.rows[0].nama}.`,
        tipe: 'laporan',
      });
    }

    await client.query('COMMIT');

    const hasil = await pool.query(`${SELECT_LAPORAN} WHERE l.laporan_id = $1`, [id]);
    return res.json({
      sukses: true,
      pesan: `Laporan ditugaskan ke ${penjaga.rows[0].nama}`,
      data: hasil.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  } finally {
    client.release();
  }
};


// POST /api/v1/laporan/:id/foto  (multipart/form-data)
// field "foto" = file gambar, field "jenis" = 'kerusakan' | 'hasil_perbaikan'
const unggahFoto = async (req, res) => {
  const { id } = req.params;
  const jenis = req.body.jenis || 'kerusakan';

  if (!['kerusakan', 'hasil_perbaikan'].includes(jenis)) {
    return res.status(400).json({ sukses: false, pesan: "Jenis foto harus 'kerusakan' atau 'hasil_perbaikan'" });
  }
  if (!req.file) {
    return res.status(400).json({ sukses: false, pesan: 'Foto wajib dilampirkan (field: foto)' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT l.laporan_id, l.pelapor_id, l.status, p.pekerjaan_id
         FROM laporan l LEFT JOIN pekerjaan p ON p.laporan_id = l.laporan_id
        WHERE l.laporan_id = $1`,
      [id]
    );
    const laporan = rows[0];
    if (!laporan) {
      return res.status(404).json({ sukses: false, pesan: 'Laporan tidak ditemukan' });
    }
    if (laporan.status === 'ditolak') {
      return res.status(400).json({ sukses: false, pesan: 'Laporan sudah ditolak' });
    }

    // Aturan akses
    if (req.user.role === 'penghuni') {
      if (laporan.pelapor_id !== req.user.akun_id) {
        return res.status(403).json({ sukses: false, pesan: 'Kamu tidak punya akses ke laporan ini' });
      }
      if (jenis !== 'kerusakan') {
        return res.status(403).json({ sukses: false, pesan: 'Foto hasil perbaikan hanya untuk penjaga' });
      }
    }
    if (jenis === 'hasil_perbaikan' && !laporan.pekerjaan_id) {
      return res.status(400).json({
        sukses: false,
        pesan: 'Ubah status laporan ke diproses dulu sebelum mengunggah foto hasil perbaikan',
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
      [id, jenis === 'hasil_perbaikan' ? laporan.pekerjaan_id : null, data.publicUrl, jenis]
    );

    return res.status(201).json({ sukses: true, pesan: 'Foto berhasil diunggah', data: foto.rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = {
  daftarLaporan, detailLaporan, buatLaporan, ubahStatusLaporan, prediksiKategori,
  daftarPenjaga, tugaskanPenjaga, unggahFoto,
};

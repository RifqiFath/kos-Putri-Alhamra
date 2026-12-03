const pool = require('../../config/db');
const { supabase, BUCKET_FOTO } = require('../../config/supabase');

// Area yang dibersihkan setiap hari (jam 9 pagi sampai selesai).
// Untuk menambah / mengganti area cukup ubah daftar ini.
const DAFTAR_AREA = [
  { kode: 'dapur', nama: 'Dapur Bersama & Tempat Cuci Piring' },
  { kode: 'jemuran', nama: 'Area Jemuran Lantai 2' },
  { kode: 'parkir', nama: 'Parkiran Motor & Lorong Masuk' },
  { kode: 'gerbang', nama: 'Ruang TV & Pagar Gerbang Utama' },
];
const KODE_AREA = DAFTAR_AREA.map((a) => a.kode);

// Tanggal hari ini menurut WIB, dihitung di database supaya tidak tergantung jam server
const SQL_HARI_INI = "(now() AT TIME ZONE 'Asia/Jakarta')::date";

const galatServer = (res, err) => {
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Gabungkan daftar area dengan data yang sudah dikirim pada satu tanggal
const susunHari = (tanggal, baris) => {
  const peta = new Map(baris.map((b) => [b.area, b]));
  const area = DAFTAR_AREA.map((a) => {
    const b = peta.get(a.kode);
    return {
      kode: a.kode,
      nama: a.nama,
      selesai: Boolean(b),
      dicek_pada: b?.dicek_pada || null,
      petugas_id: b?.petugas_id || null,
      nama_petugas: b?.nama_petugas || null,
      foto: b?.foto || null,
      catatan: b?.catatan || null,
    };
  });
  return {
    tanggal,
    area,
    jumlah_selesai: area.filter((a) => a.selesai).length,
    total_area: area.length,
  };
};

const SELECT_BARIS = `
  SELECT k.tanggal::text AS tanggal, k.area, k.petugas_id, a.nama AS nama_petugas,
         k.dicek_pada, k.foto, k.catatan
    FROM kontrol_kebersihan k
    LEFT JOIN akun a ON a.akun_id = k.petugas_id`;

// GET /api/v1/kebersihan/hari-ini   (pemilik, penjaga, kebersihan)
const checklistHariIni = async (req, res) => {
  try {
    const hari = (await pool.query(`SELECT ${SQL_HARI_INI}::text AS tanggal`)).rows[0].tanggal;
    const { rows } = await pool.query(`${SELECT_BARIS} WHERE k.tanggal = $1::date`, [hari]);
    return res.json({ sukses: true, pesan: 'Checklist kebersihan hari ini', data: susunHari(hari, rows) });
  } catch (err) {
    return galatServer(res, err);
  }
};

// GET /api/v1/kebersihan/riwayat?hari=7   (pemilik, penjaga, kebersihan) -> terbaru dulu
const riwayatKebersihan = async (req, res) => {
  const jumlahHari = Math.min(Math.max(parseInt(req.query.hari, 10) || 7, 1), 90);
  try {
    const tanggal = (await pool.query(
      `SELECT d::date::text AS tanggal
         FROM generate_series(${SQL_HARI_INI} - ($1::int - 1), ${SQL_HARI_INI}, interval '1 day') d
        ORDER BY d DESC`,
      [jumlahHari]
    )).rows.map((r) => r.tanggal);

    const { rows } = await pool.query(
      `${SELECT_BARIS} WHERE k.tanggal BETWEEN $1::date AND $2::date ORDER BY k.tanggal DESC`,
      [tanggal[tanggal.length - 1], tanggal[0]]
    );
    const perTanggal = new Map(tanggal.map((t) => [t, []]));
    rows.forEach((r) => perTanggal.get(r.tanggal)?.push(r));

    const hari = tanggal.map((t) => susunHari(t, perTanggal.get(t)));
    const totalSlot = hari.length * DAFTAR_AREA.length;
    const totalSelesai = hari.reduce((n, h) => n + h.jumlah_selesai, 0);

    return res.json({
      sukses: true,
      pesan: 'Riwayat kebersihan berhasil dimuat',
      data: {
        jumlah_hari: jumlahHari,
        area: DAFTAR_AREA,
        hari,
        persen_selesai: totalSlot ? Math.round((totalSelesai / totalSlot) * 100) : 0,
      },
    });
  } catch (err) {
    return galatServer(res, err);
  }
};

const pathDariUrl = (url) => {
  const penanda = `/object/public/${BUCKET_FOTO}/`;
  const i = (url || '').indexOf(penanda);
  return i >= 0 ? decodeURIComponent(url.slice(i + penanda.length)) : null;
};

// POST /api/v1/kebersihan/:kode   (kebersihan)  multipart: foto (wajib), catatan (opsional)
// Menandai area sudah dibersihkan hari ini. Kirim ulang = ganti foto/catatan.
const kirimLaporanArea = async (req, res) => {
  const { kode } = req.params;
  const catatan = typeof req.body.catatan === 'string' ? req.body.catatan.trim().slice(0, 300) : '';

  if (!KODE_AREA.includes(kode)) {
    return res.status(404).json({ sukses: false, pesan: 'Area tidak dikenal' });
  }
  if (!req.file) {
    return res.status(400).json({ sukses: false, pesan: 'Foto bukti area yang sudah bersih wajib dilampirkan' });
  }

  try {
    const hari = (await pool.query(`SELECT ${SQL_HARI_INI}::text AS tanggal`)).rows[0].tanggal;
    const lama = (await pool.query(
      'SELECT foto FROM kontrol_kebersihan WHERE tanggal = $1::date AND area = $2', [hari, kode]
    )).rows[0];

    // Upload foto: kebersihan/<tanggal>/<area>-<waktu>.<ekstensi>
    const ekstensi = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[req.file.mimetype];
    const path = `kebersihan/${hari}/${kode}-${Date.now()}.${ekstensi}`;
    const { error: galatUpload } = await supabase.storage
      .from(BUCKET_FOTO)
      .upload(path, req.file.buffer, { contentType: req.file.mimetype, upsert: false });
    if (galatUpload) {
      console.error('Upload foto kebersihan gagal:', galatUpload.message);
      return res.status(502).json({ sukses: false, pesan: 'Gagal mengunggah foto ke penyimpanan' });
    }
    const { data: urlPublik } = supabase.storage.from(BUCKET_FOTO).getPublicUrl(path);

    await pool.query(
      `INSERT INTO kontrol_kebersihan (tanggal, area, petugas_id, catatan, foto, dicek_pada)
       VALUES ($1::date, $2, $3, $4, $5, now())
       ON CONFLICT (tanggal, area) DO UPDATE
         SET petugas_id = EXCLUDED.petugas_id, catatan = EXCLUDED.catatan,
             foto = EXCLUDED.foto, dicek_pada = now()`,
      [hari, kode, req.user.akun_id, catatan || null, urlPublik.publicUrl]
    );

    // Foto lama (kalau mengganti) dihapus dari storage supaya tidak menumpuk
    const pathLama = pathDariUrl(lama?.foto);
    if (pathLama) {
      supabase.storage.from(BUCKET_FOTO).remove([pathLama]).catch(() => {});
    }

    const { rows } = await pool.query(`${SELECT_BARIS} WHERE k.tanggal = $1::date`, [hari]);
    const ringkasan = susunHari(hari, rows);

    // Semua area beres untuk pertama kalinya hari ini -> beri tahu pemilik
    if (!lama && ringkasan.jumlah_selesai === ringkasan.total_area) {
      await pool.query(
        `INSERT INTO notifikasi (akun_id, judul, pesan, tipe, tautan)
         SELECT a.akun_id, 'Kebersihan hari ini selesai', $1, 'umum', '/pemilik/kebersihan'
           FROM akun a
          WHERE a.role = 'pemilik' AND a.is_active
            -- cukup sekali sehari walau ada yang dibatalkan lalu dikirim ulang
            AND NOT EXISTS (
              SELECT 1 FROM notifikasi n
               WHERE n.akun_id = a.akun_id AND n.judul = 'Kebersihan hari ini selesai'
                 AND (n.created_at AT TIME ZONE 'Asia/Jakarta')::date = ${SQL_HARI_INI})`,
        [`Semua ${ringkasan.total_area} area sudah dibersihkan dan difoto. Cek di menu Laporan Kebersihan.`]
      );
    }

    const namaArea = DAFTAR_AREA.find((a) => a.kode === kode).nama;
    return res.status(lama ? 200 : 201).json({
      sukses: true,
      pesan: lama ? `Foto ${namaArea} diperbarui` : `${namaArea} ditandai bersih`,
      data: ringkasan,
    });
  } catch (err) {
    return galatServer(res, err);
  }
};

// DELETE /api/v1/kebersihan/:kode   (kebersihan) -> batalkan tanda bersih hari ini (salah pencet)
// Hanya untuk laporan hari ini milik petugas itu sendiri.
const batalkanLaporanArea = async (req, res) => {
  const { kode } = req.params;
  if (!KODE_AREA.includes(kode)) {
    return res.status(404).json({ sukses: false, pesan: 'Area tidak dikenal' });
  }
  try {
    const hari = (await pool.query(`SELECT ${SQL_HARI_INI}::text AS tanggal`)).rows[0].tanggal;
    const { rows: hapus } = await pool.query(
      `DELETE FROM kontrol_kebersihan
        WHERE tanggal = $1::date AND area = $2 AND petugas_id = $3
        RETURNING foto`,
      [hari, kode, req.user.akun_id]
    );
    if (!hapus[0]) {
      return res.status(404).json({
        sukses: false,
        pesan: 'Tidak ada laporan hari ini untuk area ini yang bisa kamu batalkan',
      });
    }
    const pathLama = pathDariUrl(hapus[0].foto);
    if (pathLama) supabase.storage.from(BUCKET_FOTO).remove([pathLama]).catch(() => {});

    const { rows } = await pool.query(`${SELECT_BARIS} WHERE k.tanggal = $1::date`, [hari]);
    return res.json({ sukses: true, pesan: 'Tanda bersih dibatalkan', data: susunHari(hari, rows) });
  } catch (err) {
    return galatServer(res, err);
  }
};

module.exports = {
  checklistHariIni, riwayatKebersihan, kirimLaporanArea, batalkanLaporanArea, DAFTAR_AREA,
};

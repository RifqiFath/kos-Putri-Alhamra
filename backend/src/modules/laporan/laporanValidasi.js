const { Joi, id, teksOpsional } = require('../../middlewares/validasi');

// Skema Joi modul laporan kerusakan (lapis pertama).
// Aturan yang butuh data database (alur status, hak penjaga, laporan sudah dibatalkan, dst.)
// tetap diperiksa di laporanController.

const STATUS = ['menunggu', 'diproses', 'selesai', 'ditolak', 'dibatalkan'];
const STATUS_UBAH = ['diproses', 'selesai', 'ditolak'];
const KATEGORI = ['plumbing', 'listrik', 'furnitur', 'kebersihan', 'lainnya'];
const PRIORITAS = ['rendah', 'sedang', 'tinggi', 'darurat'];

// Pilihan dari daftar, huruf besar/kecil diabaikan (controller yang menyeragamkan ke huruf kecil).
// Body tidak dikonversi oleh middleware, jadi pengecekan manual lewat custom.
const pilihan = (label, daftar) => Joi.string().custom((v, h) => (
  daftar.includes(v.trim().toLowerCase()) ? v : h.error('any.only')
)).label(label).messages({ 'any.only': `${label} harus salah satu dari: ${daftar.join(', ')}` });

// Judul wajib: tidak boleh kosong setelah spasi dibuang, maksimal 100 karakter
const judulWajib = Joi.string().custom((v, h) => {
  const t = v.trim();
  if (t === '') return h.error('string.empty');
  if (t.length > 100) return h.error('string.max', { limit: 100 });
  return v;
}).required().label('Judul');

// Deskripsi wajib, minimal 10 karakter (setelah spasi dibuang), maksimal 2000
const deskripsiWajib = Joi.string().custom((v, h) => {
  const t = v.trim();
  if (t === '') return h.error('string.empty');
  if (t.length < 10) return h.error('string.min', { limit: 10 });
  if (t.length > 2000) return h.error('string.max', { limit: 2000 });
  return v;
}).required().label('Deskripsi').messages({
  'string.empty': 'Deskripsi kerusakan wajib diisi',
  'string.min': 'Deskripsi minimal 10 karakter supaya penjaga mudah memahami masalahnya',
  'any.required': 'Deskripsi kerusakan wajib diisi',
});

const paramsId = Joi.object({ id: id('ID laporan') });

module.exports = {
  // GET /laporan?status=
  daftar: {
    query: Joi.object({ status: Joi.string().valid(...STATUS).label('Status') }),
  },

  // GET /laporan/ringkasan?bulan=3|6|12  (tanpa bulan = semua data)
  ringkasan: {
    query: Joi.object({ bulan: Joi.number().integer().valid(3, 6, 12).label('Periode') }),
  },

  // GET /laporan/:id
  detail: { params: paramsId },

  // POST /laporan/prediksi
  prediksi: {
    body: Joi.object({
      judul: teksOpsional('Judul', 100),
      deskripsi: teksOpsional('Deskripsi', 2000),
    }),
  },

  // POST /laporan
  buat: {
    body: Joi.object({
      judul: judulWajib,
      deskripsi: deskripsiWajib,
      lokasi_detail: teksOpsional('Lokasi', 100),
      kamar_id: Joi.number().integer().positive().allow(null).label('Kamar'),
      // Cadangan dari browser kalau layanan AI mati
      kategori: pilihan('Kategori', KATEGORI).allow('', null),
      prioritas: pilihan('Prioritas', PRIORITAS).allow('', null),
      confidence: Joi.any(), // dikirim frontend tetapi diabaikan backend
    }),
  },

  // PATCH /laporan/:id  (penghuni: edit selama menunggu)
  edit: {
    params: paramsId,
    body: Joi.object({
      judul: judulWajib.optional(),
      deskripsi: deskripsiWajib.optional(),
      lokasi_detail: teksOpsional('Lokasi', 100),
    }),
  },

  // PATCH /laporan/:id/batal
  batal: {
    params: paramsId,
    body: Joi.object({ alasan: teksOpsional('Alasan', 500) }),
  },

  // POST /laporan/:id/foto  (multipart: semua field berupa teks; file diperiksa controller)
  foto: {
    params: paramsId,
    body: Joi.object({
      jenis: Joi.string().valid('kerusakan', 'proses', 'hasil_perbaikan').label('Jenis foto')
        .messages({ 'any.only': "Jenis foto harus 'kerusakan', 'proses', atau 'hasil_perbaikan'" }),
    }),
  },

  // PATCH /laporan/:id/tugaskan  (pemilik)
  tugaskan: {
    params: paramsId,
    body: Joi.object({
      penjaga_id: id('Penjaga').messages({ 'any.required': 'Pilih penjaga yang akan ditugaskan' }),
    }),
  },

  // PATCH /laporan/:id/status  (penjaga)
  status: {
    params: paramsId,
    body: Joi.object({
      status: Joi.string().valid(...STATUS_UBAH).required().label('Status')
        .messages({ 'any.only': `Status harus salah satu dari: ${STATUS_UBAH.join(', ')}` }),
      catatan: teksOpsional('Catatan', 1000),
      biaya_realisasi: Joi.number().min(0).max(1000000000).allow(null).label('Biaya perbaikan'),
      alasan: teksOpsional('Alasan', 500),
    }).custom((b, h) => (
      b.status === 'ditolak' && String(b.alasan || '').trim().length < 5
        ? h.message('Alasan penolakan wajib diisi (minimal 5 karakter) supaya penghuni tahu alasannya')
        : b
    )),
  },

  // PATCH /laporan/:id/hasil  (pemilik: periksa hasil perbaikan yang sudah selesai)
  hasil: {
    params: paramsId,
    body: Joi.object({
      keputusan: Joi.string().valid('terima', 'ulang').required().label('Keputusan')
        .messages({ 'any.only': "Keputusan harus 'terima' atau 'ulang'" }),
      catatan: teksOpsional('Catatan', 500),
    }).custom((b, h) => (
      b.keputusan === 'ulang' && String(b.catatan || '').trim().length < 5
        ? h.message('Jelaskan apa yang perlu diperbaiki ulang (minimal 5 karakter)')
        : b
    )),
  },

  // PATCH /laporan/:id/tinjau  (pemilik, penjaga: tebakan AI sudah benar)
  tinjau: {
    params: paramsId,
    body: Joi.object({ catatan: teksOpsional('Catatan', 300) }),
  },

  // PATCH /laporan/:id/kategori  (pemilik, penjaga: koreksi tebakan AI)
  kategori: {
    params: paramsId,
    body: Joi.object({
      kategori: pilihan('Kategori', KATEGORI).required(),
      prioritas: pilihan('Prioritas', PRIORITAS).allow('', null),
      catatan: teksOpsional('Catatan', 300),
    }),
  },
};

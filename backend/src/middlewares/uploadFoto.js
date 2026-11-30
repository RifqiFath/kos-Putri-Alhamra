const multer = require('multer');

const BATAS_UKURAN = 5 * 1024 * 1024; // 5 MB
const TIPE_DIIZINKAN = ['image/jpeg', 'image/png', 'image/webp'];

// Simpan file sementara di memori, lalu langsung dikirim ke Supabase Storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: BATAS_UKURAN },
  fileFilter: (req, file, cb) => {
    if (TIPE_DIIZINKAN.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Format foto harus JPG, PNG, atau WEBP'));
  },
});


const uploadSatuFoto = (namaField) => (req, res, next) => {
  upload.single(namaField)(req, res, (err) => {
    if (!err) return next();
    const pesan = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran foto maksimal 5 MB' : err.message;
    return res.status(400).json({ sukses: false, pesan });
  });
};

module.exports = { uploadSatuFoto };

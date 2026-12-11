const express = require('express');
const { daftarNotifikasi, tandaiDibaca, tandaiSemuaDibaca } = require('./notifikasi.controller');
const { verifikasiToken } = require('../../middlewares/auth');

const router = express.Router();
// Semua rute notifikasi wajib melalui verifikasi token autentikasi
router.use(verifikasiToken);

// Mengambil daftar notifikasi pengguna yang sedang login
router.get('/', daftarNotifikasi);
// Menandai seluruh notifikasi yang belum dibaca sebagai sudah dibaca
router.patch('/baca-semua', tandaiSemuaDibaca);
// Menandai satu notifikasi tertentu berdasarkan ID sebagai sudah dibaca
router.patch('/:id/baca', tandaiDibaca);

module.exports = router;

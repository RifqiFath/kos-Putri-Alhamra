const express = require('express');
const {
  daftarPenghuni,
  tambahPenghuni,
  akhiriHunian,
  resetPassword,
} = require('./penghuni.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

// Semua rute pengelolaan penghuni hanya dapat diakses oleh pemilik kos yang terautentikasi
router.use(verifikasiToken, cekRole('pemilik'));

// Mengambil daftar penghuni (aktif atau keluar)
router.get('/', daftarPenghuni);
// Menambahkan penghuni baru beserta akun dan huniannya
router.post('/', tambahPenghuni);
// Mengakhiri hunian aktif penghuni
router.patch('/:id/keluar', akhiriHunian);
// Mereset password akun penghuni ke password sementara
router.post('/:id/reset-password', resetPassword);

module.exports = router;

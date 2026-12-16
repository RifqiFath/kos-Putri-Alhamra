const express = require('express');
const {
  daftarPenghuni,
  tambahPenghuni,
  akhiriHunian,
  resetPassword,
} = require('./penghuni.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./penghuni.validasi');

const router = express.Router();

// Semua rute pengelolaan penghuni hanya dapat diakses oleh pemilik kos yang terautentikasi
router.use(verifikasiToken, cekRole('pemilik'));

// Mengambil daftar penghuni (aktif atau keluar)
router.get('/', validasi(S.daftar), daftarPenghuni);
// Menambahkan penghuni baru beserta akun dan huniannya
router.post('/', validasi(S.tambah), tambahPenghuni);
// Mengakhiri hunian aktif penghuni
router.patch('/:id/keluar', validasi(S.keluar), akhiriHunian);
// Mereset password akun penghuni ke password sementara
router.post('/:id/reset-password', validasi(S.resetPassword), resetPassword);

module.exports = router;

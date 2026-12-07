const express = require('express');
const { daftarTagihan, detailTagihan, terbitkan } = require('./tagihan.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./tagihan.validasi');

const router = express.Router();
// Semua rute tagihan wajib melalui verifikasi token autentikasi
router.use(verifikasiToken);

// Mengambil daftar tagihan (dapat diakses pemilik maupun penghuni)
router.get('/', cekRole('pemilik', 'penghuni'), validasi(S.daftar), daftarTagihan);
// Menerbitkan tagihan baru secara manual (khusus pemilik)
router.post('/terbitkan', cekRole('pemilik'), validasi(S.terbitkan), terbitkan);
// Mengambil detail satu tagihan berdasarkan ID (pemilik maupun penghuni)
router.get('/:id', cekRole('pemilik', 'penghuni'), validasi(S.detail), detailTagihan);

module.exports = router;

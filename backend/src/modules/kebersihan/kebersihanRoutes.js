const express = require('express');
const {
  checklistHariIni, riwayatKebersihan, kirimLaporanArea, batalkanLaporanArea,
} = require('./kebersihanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { uploadSatuFoto } = require('../../middlewares/uploadFoto');
const { validasi } = require('../../middlewares/validasi');
const S = require('./kebersihanValidasi');

const router = express.Router();
router.use(verifikasiToken);

const bolehLihat = cekRole('pemilik', 'penjaga', 'kebersihan');

router.get('/hari-ini', bolehLihat, checklistHariIni);
router.get('/riwayat', bolehLihat, validasi(S.riwayat), riwayatKebersihan);
// Hanya petugas kebersihan yang mengirim laporan (penjaga & pemilik memantau)
router.post('/:kode', cekRole('kebersihan'), uploadSatuFoto('foto'), validasi(S.kirim), kirimLaporanArea);
router.delete('/:kode', cekRole('kebersihan'), validasi(S.batal), batalkanLaporanArea);

module.exports = router;

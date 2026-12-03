const express = require('express');
const {
  checklistHariIni, riwayatKebersihan, kirimLaporanArea, batalkanLaporanArea,
} = require('./kebersihanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { uploadSatuFoto } = require('../../middlewares/uploadFoto');

const router = express.Router();
router.use(verifikasiToken);

const bolehLihat = cekRole('pemilik', 'penjaga', 'kebersihan');

router.get('/hari-ini', bolehLihat, checklistHariIni);
router.get('/riwayat', bolehLihat, riwayatKebersihan);
// Hanya petugas kebersihan yang mengirim laporan (penjaga & pemilik memantau)
router.post('/:kode', cekRole('kebersihan'), uploadSatuFoto('foto'), kirimLaporanArea);
router.delete('/:kode', cekRole('kebersihan'), batalkanLaporanArea);

module.exports = router;

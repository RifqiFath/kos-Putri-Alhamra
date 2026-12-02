const express = require('express');
const { daftarTarif, pratinjauTarif, ubahAcKamar, ubahPaketHunian } = require('./tarifController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint tarif wajib login

router.get('/', cekRole('pemilik', 'penjaga'), daftarTarif);
router.get('/hitung', cekRole('pemilik'), pratinjauTarif);
router.patch('/kamar/:kamarId/ac', cekRole('pemilik'), ubahAcKamar);
router.patch('/hunian/:hunianId/paket', cekRole('pemilik'), ubahPaketHunian);

module.exports = router;

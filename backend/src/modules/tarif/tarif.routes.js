const express = require('express');
const { daftarTarif, pratinjauTarif, ubahAcKamar, ubahPaketHunian } = require('./tarif.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./tarif.validasi');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint tarif wajib login

router.get('/', cekRole('pemilik', 'penjaga'), validasi(S.daftar), daftarTarif);
router.get('/hitung', cekRole('pemilik'), validasi(S.hitung), pratinjauTarif);
router.patch('/kamar/:kamarId/ac', cekRole('pemilik'), validasi(S.ubahAc), ubahAcKamar);
router.patch('/hunian/:hunianId/paket', cekRole('pemilik'), validasi(S.ubahPaket), ubahPaketHunian);

module.exports = router;

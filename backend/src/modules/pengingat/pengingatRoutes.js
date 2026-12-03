const express = require('express');
const { lihatPengaturan, simpanPengaturan, kirimManual } = require('./pengingatController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./pengingatValidasi');

const router = express.Router();

router.use(verifikasiToken, cekRole('pemilik')); // pengaturan dan pengiriman pengingat hanya milik pemilik

router.get('/pengaturan', lihatPengaturan);
router.put('/pengaturan', validasi(S.simpan), simpanPengaturan);
router.post('/kirim', validasi(S.kirim), kirimManual);

module.exports = router;

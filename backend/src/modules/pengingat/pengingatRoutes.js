const express = require('express');
const { lihatPengaturan, simpanPengaturan, kirimManual } = require('./pengingatController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken, cekRole('pemilik')); // pengaturan dan pengiriman pengingat hanya milik pemilik

router.get('/pengaturan', lihatPengaturan);
router.put('/pengaturan', simpanPengaturan);
router.post('/kirim', kirimManual);

module.exports = router;

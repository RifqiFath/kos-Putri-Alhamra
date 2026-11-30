const express = require('express');
const { daftarKamar } = require('./kamarController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.get('/', verifikasiToken, cekRole('pemilik', 'penjaga'), daftarKamar);

module.exports = router;

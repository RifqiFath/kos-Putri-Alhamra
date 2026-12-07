const express = require('express');
const { daftarKamar } = require('./kamar.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

// Rute kamar: mengambil daftar seluruh kamar (khusus pemilik dan penjaga yang terautentikasi)
router.get('/', verifikasiToken, cekRole('pemilik', 'penjaga'), daftarKamar);

module.exports = router;

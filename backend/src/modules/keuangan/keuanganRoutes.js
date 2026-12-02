const express = require('express');
const { daftarTransaksi, ringkasan } = require('./keuanganController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint keuangan wajib login

router.get('/transaksi', cekRole('pemilik', 'penjaga'), daftarTransaksi);
router.get('/ringkasan', cekRole('pemilik'), ringkasan);

module.exports = router;

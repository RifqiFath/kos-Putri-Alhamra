const express = require('express');
const { daftarTransaksi, ringkasan, tren } = require('./keuanganController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./keuanganValidasi');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint keuangan wajib login

router.get('/transaksi', cekRole('pemilik', 'penjaga'), validasi(S.transaksi), daftarTransaksi);
router.get('/ringkasan', cekRole('pemilik'), validasi(S.ringkasan), ringkasan);
router.get('/tren', cekRole('pemilik'), validasi(S.tren), tren);

module.exports = router;

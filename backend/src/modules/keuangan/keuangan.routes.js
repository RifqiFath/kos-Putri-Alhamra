const express = require('express');
const { daftarTransaksi, ringkasan, tren } = require('./keuangan.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./keuangan.validasi');

const router = express.Router();
// Semua endpoint keuangan wajib terautentikasi
router.use(verifikasiToken);

// Endpoint melihat daftar transaksi buku kas (pemilik melihat semua, penjaga melihat pengeluarannya sendiri)
router.get('/transaksi', cekRole('pemilik', 'penjaga'), validasi(S.transaksi), daftarTransaksi);
// Endpoint melihat ringkasan keuangan dan status tagihan (khusus pemilik)
router.get('/ringkasan', cekRole('pemilik'), validasi(S.ringkasan), ringkasan);
// Endpoint melihat tren keuangan bulanan (khusus pemilik)
router.get('/tren', cekRole('pemilik'), validasi(S.tren), tren);

module.exports = router;

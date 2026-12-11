const express = require('express');
const { catatPengeluaran, batalkanPengeluaran } = require('./pengeluaran.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./pengeluaran.validasi');

const router = express.Router();
// Semua endpoint pengeluaran wajib terautentikasi
router.use(verifikasiToken);

// Endpoint mencatat pengeluaran baru (diizinkan untuk pemilik dan penjaga)
router.post('/', cekRole('pemilik', 'penjaga'), validasi(S.catat), catatPengeluaran);
// Endpoint membatalkan catatan pengeluaran (khusus pemilik)
router.patch('/:id/batalkan', cekRole('pemilik'), validasi(S.batalkan), batalkanPengeluaran);

module.exports = router;

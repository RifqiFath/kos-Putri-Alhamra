const express = require('express');
const { catatPengeluaran, batalkanPengeluaran } = require('./pengeluaranController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./pengeluaranValidasi');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint pengeluaran wajib login

router.post('/', cekRole('pemilik', 'penjaga'), validasi(S.catat), catatPengeluaran);
router.patch('/:id/batalkan', cekRole('pemilik'), validasi(S.batalkan), batalkanPengeluaran);

module.exports = router;

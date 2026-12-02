const express = require('express');
const { catatPengeluaran, batalkanPengeluaran } = require('./pengeluaranController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint pengeluaran wajib login

router.post('/', cekRole('pemilik', 'penjaga'), catatPengeluaran);
router.patch('/:id/batalkan', cekRole('pemilik'), batalkanPengeluaran);

module.exports = router;

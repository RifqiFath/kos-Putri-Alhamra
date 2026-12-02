const express = require('express');
const { unggahBukti, verifikasi } = require('./pembayaranController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint pembayaran wajib login

router.post('/:tagihanId/bukti', cekRole('penghuni'), unggahBukti);           // penghuni: unggah bukti
router.patch('/:tagihanId/verifikasi', cekRole('pemilik'), verifikasi);       // pemilik: setujui / tolak

module.exports = router;

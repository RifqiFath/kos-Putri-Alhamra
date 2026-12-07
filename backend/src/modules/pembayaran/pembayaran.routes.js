const express = require('express');
const { unggahBukti, verifikasi } = require('./pembayaran.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./pembayaran.validasi');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint pembayaran wajib login

router.post('/:tagihanId/bukti', cekRole('penghuni'), validasi(S.unggah), unggahBukti);           // penghuni: unggah bukti
router.patch('/:tagihanId/verifikasi', cekRole('pemilik'), validasi(S.verifikasi), verifikasi);       // pemilik: setujui / tolak

module.exports = router;

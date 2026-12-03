const express = require('express');
const { daftarTagihan, detailTagihan, terbitkan } = require('./tagihanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./tagihanValidasi');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint tagihan wajib login

router.get('/', cekRole('pemilik', 'penghuni'), validasi(S.daftar), daftarTagihan);
router.post('/terbitkan', cekRole('pemilik'), validasi(S.terbitkan), terbitkan);
router.get('/:id', cekRole('pemilik', 'penghuni'), validasi(S.detail), detailTagihan);

module.exports = router;

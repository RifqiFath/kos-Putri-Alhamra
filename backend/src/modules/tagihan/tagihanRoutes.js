const express = require('express');
const { daftarTagihan, detailTagihan, terbitkan } = require('./tagihanController');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua endpoint tagihan wajib login

router.get('/', cekRole('pemilik', 'penghuni'), daftarTagihan);
router.post('/terbitkan', cekRole('pemilik'), terbitkan);
router.get('/:id', cekRole('pemilik', 'penghuni'), detailTagihan);

module.exports = router;

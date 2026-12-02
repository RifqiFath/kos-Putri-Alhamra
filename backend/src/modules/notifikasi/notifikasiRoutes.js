const express = require('express');
const { daftarNotifikasi, tandaiDibaca, tandaiSemuaDibaca } = require('./notifikasiController');
const { verifikasiToken } = require('../../middlewares/auth');

const router = express.Router();
router.use(verifikasiToken);

router.get('/', daftarNotifikasi);
router.patch('/baca-semua', tandaiSemuaDibaca); // sebelum /:id
router.patch('/:id/baca', tandaiDibaca);

module.exports = router;

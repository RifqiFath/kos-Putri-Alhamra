const express = require('express');
const { daftarNotifikasi, jumlahBelumDibaca, tandaiDibaca, tandaiSemuaDibaca } = require('./notifikasiController');
const { verifikasiToken } = require('../../middlewares/auth');

const router = express.Router();

router.use(verifikasiToken); // semua role boleh, tapi hanya melihat notifikasi miliknya sendiri

router.get('/', daftarNotifikasi);
router.get('/belum-dibaca', jumlahBelumDibaca);
router.patch('/baca-semua', tandaiSemuaDibaca);
router.patch('/:id/baca', tandaiDibaca);

module.exports = router;

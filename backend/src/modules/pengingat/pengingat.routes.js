const express = require('express');
const { lihatPengaturan, simpanPengaturan, kirimManual } = require('./pengingat.controller');
const { verifikasiToken, cekRole } = require('../../middlewares/auth');
const { validasi } = require('../../middlewares/validasi');
const S = require('./pengingat.validasi');

const router = express.Router();
// Semua rute pengingat hanya dapat diakses oleh pemilik kos yang terautentikasi
router.use(verifikasiToken, cekRole('pemilik'));

// Mengambil pengaturan pengingat otomatis
router.get('/pengaturan', lihatPengaturan);
// Memperbarui pengaturan pengingat otomatis
router.put('/pengaturan', validasi(S.simpan), simpanPengaturan);
// Mengirim pengingat tagihan secara manual
router.post('/kirim', validasi(S.kirim), kirimManual);

module.exports = router;

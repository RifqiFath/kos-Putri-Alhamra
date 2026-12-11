const express = require('express');
const { login, me, gantiPassword } = require('./auth.controller');
const { verifikasiToken } = require('../../middlewares/auth');
const { batasLogin, batasGantiPassword } = require('../../middlewares/batasLogin');
const { validasi } = require('../../middlewares/validasi');
const S = require('./auth.validasi');

const router = express.Router();

// Rute autentikasi: login, profil pengguna aktif, dan penggantian password
router.post('/login', batasLogin, validasi(S.login), login);
router.get('/me', verifikasiToken, me);
router.patch('/password', verifikasiToken, batasGantiPassword, validasi(S.gantiPassword), gantiPassword);

module.exports = router;

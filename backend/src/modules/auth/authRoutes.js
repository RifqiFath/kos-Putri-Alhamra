const express = require('express');
const { login, me, gantiPassword } = require('./authController');
const { verifikasiToken } = require('../../middlewares/auth');
const { batasLogin, batasGantiPassword } = require('../../middlewares/batasLogin');
const { validasi } = require('../../middlewares/validasi');
const S = require('./authValidasi');

const router = express.Router();

router.post('/login', batasLogin, validasi(S.login), login);
router.get('/me', verifikasiToken, me);
router.patch('/password', verifikasiToken, batasGantiPassword, validasi(S.gantiPassword), gantiPassword);

module.exports = router;

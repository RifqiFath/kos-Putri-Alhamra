const express = require('express');
const { login, me, gantiPassword } = require('./authController');
const { verifikasiToken } = require('../../middlewares/auth');
const { batasLogin } = require('../../middlewares/batasLogin');

const router = express.Router();

router.post('/login', batasLogin, login);
router.get('/me', verifikasiToken, me);
router.patch('/password', verifikasiToken, gantiPassword);

module.exports = router;

const express = require('express');
const { login, me } = require('./authController');
const { verifikasiToken } = require('../../middlewares/auth');

const router = express.Router();

router.post('/login', login);
router.get('/me', verifikasiToken, me);

module.exports = router;
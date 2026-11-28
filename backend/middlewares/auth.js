const jwt = require('jsonwebtoken');

// Cek token JWT di header: Authorization: Bearer <token>
const verifikasiToken = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ sukses: false, pesan: 'Token tidak ditemukan, silakan login' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { akun_id, role }
    next();
  } catch (err) {
    return res.status(401).json({ sukses: false, pesan: 'Token tidak valid atau sudah kedaluwarsa' });
  }
};

// Batasi akses berdasarkan role, contoh: cekRole('penjaga', 'pemilik')
const cekRole = (...roleDiizinkan) => (req, res, next) => {
  if (!roleDiizinkan.includes(req.user.role)) {
    return res.status(403).json({ sukses: false, pesan: 'Kamu tidak punya akses ke fitur ini' });
  }
  next();
};

module.exports = { verifikasiToken, cekRole };
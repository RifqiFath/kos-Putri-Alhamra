const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Cek token JWT di header: Authorization: Bearer <token>
// lalu pastikan akunnya masih ada dan aktif di database.
const verifikasiToken = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ sukses: false, pesan: 'Token tidak ditemukan, silakan login' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET); // { akun_id, role }
  } catch (err) {
    return res.status(401).json({ sukses: false, pesan: 'Token tidak valid atau sudah kedaluwarsa' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT akun_id, role, is_active FROM akun WHERE akun_id = $1',
      [payload.akun_id]
    );
    const akun = rows[0];
    if (!akun || !akun.is_active) {
      return res.status(401).json({ sukses: false, pesan: 'Sesi tidak valid, silakan login ulang' });
    }
    // Role diambil dari database (bukan dari token), jadi perubahan role langsung berlaku
    req.user = { akun_id: akun.akun_id, role: akun.role };
    return next();
  } catch (err) {
    // Database bermasalah -> 500, jangan dianggap "sesi habis"
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// Batasi akses berdasarkan role, contoh: cekRole('penjaga', 'pemilik')
const cekRole = (...roleDiizinkan) => (req, res, next) => {
  if (!roleDiizinkan.includes(req.user.role)) {
    return res.status(403).json({ sukses: false, pesan: 'Kamu tidak punya akses ke fitur ini' });
  }
  return next();
};

module.exports = { verifikasiToken, cekRole };

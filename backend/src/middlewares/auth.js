const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Satu-satunya algoritma yang diterima: token dengan algoritma lain langsung ditolak
const OPSI_JWT = { algorithms: ['HS256'] };

// Cek token JWT di header: Authorization: Bearer <token>
// lalu pastikan akunnya masih ada, aktif, dan password-nya belum diganti sejak token dibuat.
const verifikasiToken = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ sukses: false, pesan: 'Token tidak ditemukan, silakan login' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, OPSI_JWT); // { akun_id, role, iat, exp }
  } catch (err) {
    return res.status(401).json({ sukses: false, pesan: 'Token tidak valid atau sudah kedaluwarsa' });
  }

  try {
    // to_jsonb: tetap jalan walaupun kolom password_diganti_pada belum dibuat (008 belum dijalankan)
    const { rows } = await pool.query(
      `SELECT a.akun_id, a.role, a.is_active,
              FLOOR(EXTRACT(EPOCH FROM (to_jsonb(a) ->> 'password_diganti_pada')::timestamptz))::bigint AS diganti_detik
         FROM akun a WHERE a.akun_id = $1`,
      [payload.akun_id]
    );
    const akun = rows[0];
    if (!akun || !akun.is_active) {
      return res.status(401).json({ sukses: false, pesan: 'Sesi tidak valid, silakan login ulang' });
    }
    // Token dibuat sebelum password terakhir diganti -> sesi lama, tolak
    if (akun.diganti_detik !== null && Number(payload.iat) < Number(akun.diganti_detik)) {
      return res.status(401).json({
        sukses: false,
        pesan: 'Password akun ini sudah diganti, silakan login ulang',
      });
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

// Buat token login (dipakai saat login & setelah ganti password).
// iatDetik opsional: setelah ganti password, waktu token disamakan dengan jam database
// supaya token baru tidak ikut tertolak kalau jam server backend sedikit tertinggal.
const buatToken = (akun, iatDetik = null) => jwt.sign(
  iatDetik ? { akun_id: akun.akun_id, role: akun.role, iat: iatDetik } : { akun_id: akun.akun_id, role: akun.role },
  process.env.JWT_SECRET,
  { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
);

module.exports = { verifikasiToken, cekRole, buatToken };

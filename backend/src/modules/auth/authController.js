const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../../config/db');

const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ sukses: false, pesan: 'Username dan password wajib diisi' });
    }

    const { rows } = await pool.query(
      'SELECT akun_id, username, password, nama, role, is_active FROM akun WHERE username = $1',
      [username]
    );
    const akun = rows[0];

    // Pesan error dibuat sama supaya orang lain tidak bisa menebak username mana yang terdaftar
    if (!akun || !(await bcrypt.compare(password, akun.password))) {
      return res.status(401).json({ sukses: false, pesan: 'Username atau password salah' });
    }

    if (!akun.is_active) {
      return res.status(403).json({ sukses: false, pesan: 'Akun tidak aktif' });
    }

    const token = jwt.sign(
      { akun_id: akun.akun_id, role: akun.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );

    return res.json({
      sukses: true,
      pesan: 'Login berhasil',
      data: {
        token,
        akun: { akun_id: akun.akun_id, username: akun.username, nama: akun.nama, role: akun.role },
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

const me = async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT akun_id, username, nama, no_hp, role FROM akun WHERE akun_id = $1',
      [req.user.akun_id]
    );
    if (!rows[0]) {
      return res.status(404).json({ sukses: false, pesan: 'Akun tidak ditemukan' });
    }
    return res.json({ sukses: true, pesan: 'Data akun berhasil dimuat', data: rows[0] });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { login, me };
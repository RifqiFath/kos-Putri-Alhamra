const bcrypt = require('bcryptjs');
const pool = require('../../config/db');
const { buatToken } = require('../../middlewares/auth');

const PESAN_GAGAL = 'Username atau password salah';

//hash palsu untuk mencegah timing attack (agar waktu respon sama walau username tidak ada)
const HASH_PALSU = '$2a$10$.tFLRkv546rr4mZ.qVvT8Oy6chwSZKaYe5sbzREvqhEjwVUvqLyUu';

const login = async (req, res) => {
  try {
    const body = req.body || {}; // body bukan JSON -> anggap kosong, bukan error 500
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      return res.status(400).json({ sukses: false, pesan: 'Username dan password wajib diisi' });
    }
    if (username.length > 100 || password.length > 200) {
      return res.status(400).json({ sukses: false, pesan: 'Username atau password terlalu panjang' });
    }

    const { rows } = await pool.query(
      `SELECT akun_id, username, password, nama, role, is_active
         FROM akun WHERE LOWER(username) = $1`,
      [username]
    );
    const akun = rows[0];

    //bcrypt
    const hashDicek = akun && akun.password ? akun.password : HASH_PALSU;
    const passwordCocok = await bcrypt.compare(password, hashDicek);

    // Valid hanya jika: akun ada, aktif, punya password, dan password cocok.
    // Semua kegagalan dibalas pesan yang sama (tidak membocorkan akun mana yang terdaftar).
    if (!akun || !akun.is_active || !akun.password || !passwordCocok) {
      return res.status(401).json({ sukses: false, pesan: PESAN_GAGAL });
    }

    const token = buatToken(akun);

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

// PATCH /api/v1/auth/password   body: { password_lama, password_baru }
// Semua role bisa mengganti password sendiri.
// Setelah berhasil, semua token lama akun ini tidak berlaku (trigger 008), jadi
// perangkat ini diberi token baru supaya tetap login. Perangkat lain harus login ulang.
const gantiPassword = async (req, res) => {
  const body = req.body || {};
  const lama = typeof body.password_lama === 'string' ? body.password_lama : '';
  const baru = typeof body.password_baru === 'string' ? body.password_baru : '';

  if (!lama || !baru) {
    return res.status(400).json({ sukses: false, pesan: 'Password lama dan password baru wajib diisi' });
  }
  if (baru.length < 8 || baru.length > 72) {
    return res.status(400).json({ sukses: false, pesan: 'Password baru harus 8–72 karakter' });
  }
  if (baru === lama) {
    return res.status(400).json({ sukses: false, pesan: 'Password baru harus berbeda dari password lama' });
  }

  try {
    const { rows } = await pool.query('SELECT password, role FROM akun WHERE akun_id = $1', [req.user.akun_id]);
    const hashLama = rows[0]?.password;
    if (!hashLama || !(await bcrypt.compare(lama, hashLama))) {
      return res.status(400).json({ sukses: false, pesan: 'Password lama salah' });
    }

    const hashBaru = await bcrypt.hash(baru, 10);
    const hasil = await pool.query(
      `UPDATE akun a SET password = $2 WHERE a.akun_id = $1
       RETURNING FLOOR(EXTRACT(EPOCH FROM (to_jsonb(a) ->> 'password_diganti_pada')::timestamptz))::bigint AS diganti_detik`,
      [req.user.akun_id, hashBaru]
    );
    const iat = hasil.rows[0]?.diganti_detik ? Number(hasil.rows[0].diganti_detik) : null;
    return res.json({
      sukses: true,
      pesan: 'Password berhasil diganti. Perangkat lain yang memakai akun ini harus login ulang.',
      data: { token: buatToken({ akun_id: req.user.akun_id, role: rows[0].role }, iat) },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { login, me, gantiPassword };

const authService = require('./auth.service');

// Menangani error dari layer service dan mengirim respon JSON sesuai statusCode atau 500 jika tak terduga.
// Parameter: res (Express Response), err (Error). Mengembalikan respon HTTP JSON.
const tanganiGalat = (res, err) => {
  if (err.statusCode) {
    return res.status(err.statusCode).json({ sukses: false, pesan: err.message });
  }
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Handler endpoint POST /login untuk memproses autentikasi pengguna dan mengembalikan token JWT.
// Parameter: req (Express Request), res (Express Response). Mengembalikan respon JSON berisi token dan data akun.
const login = async (req, res) => {
  try {
    const body = req.body || {};
    const data = await authService.prosesLogin(body.username, body.password);
    return res.json({ sukses: true, pesan: 'Login berhasil', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

// Handler endpoint GET /me untuk mengambil profil akun pengguna yang sedang terautentikasi.
// Parameter: req (Express Request), res (Express Response). Mengembalikan respon JSON berisi profil akun.
const me = async (req, res) => {
  try {
    const data = await authService.ambilProfilSaya(req.user.akun_id);
    return res.json({ sukses: true, pesan: 'Data akun berhasil dimuat', data });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

// Handler endpoint PATCH /password untuk mengganti password pengguna yang sedang login.
// Parameter: req (Express Request), res (Express Response). Mengembalikan respon JSON berisi token baru.
const gantiPassword = async (req, res) => {
  try {
    const body = req.body || {};
    const data = await authService.prosesGantiPassword(
      req.user.akun_id,
      body.password_lama,
      body.password_baru
    );
    return res.json({
      sukses: true,
      pesan: 'Password berhasil diganti. Perangkat lain yang memakai akun ini harus login ulang.',
      data,
    });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { login, me, gantiPassword };

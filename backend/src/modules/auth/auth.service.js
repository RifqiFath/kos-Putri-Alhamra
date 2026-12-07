const bcrypt = require('bcryptjs');
const { buatToken } = require('../../middlewares/auth');
const authRepo = require('./auth.repository');

const PESAN_GAGAL = 'Username atau password salah';
// Hash palsu untuk mencegah timing attack agar waktu respon sama meski username tidak ada
const HASH_PALSU = '$2a$10$.tFLRkv546rr4mZ.qVvT8Oy6chwSZKaYe5sbzREvqhEjwVUvqLyUu';

// Membuat objek Error dengan properti statusCode HTTP untuk dilempar ke controller.
// Parameter: status (number), pesan (string). Mengembalikan instance Error.
const buatGalat = (status, pesan) => {
  const err = new Error(pesan);
  err.statusCode = status;
  return err;
};

// Memvalidasi kredensial login, mencocokkan password dengan bcrypt, dan membuat token JWT.
// Parameter: usernameMentah (string), passwordMentah (string). Mengembalikan { token, akun }.
const prosesLogin = async (usernameMentah, passwordMentah) => {
  const username = typeof usernameMentah === 'string' ? usernameMentah.trim().toLowerCase() : '';
  const password = typeof passwordMentah === 'string' ? passwordMentah : '';

  if (!username || !password) {
    throw buatGalat(400, 'Username dan password wajib diisi');
  }
  if (username.length > 100 || password.length > 200) {
    throw buatGalat(400, 'Username atau password terlalu panjang');
  }

  const akun = await authRepo.cariBerdasarkanUsername(username);
  const hashDicek = akun && akun.password ? akun.password : HASH_PALSU;
  const passwordCocok = await bcrypt.compare(password, hashDicek);

  if (!akun || !akun.is_active || !akun.password || !passwordCocok) {
    throw buatGalat(401, PESAN_GAGAL);
  }

  const token = buatToken(akun);
  return {
    token,
    akun: {
      akun_id: akun.akun_id,
      username: akun.username,
      nama: akun.nama,
      role: akun.role,
    },
  };
};

// Mengambil data profil akun milik pengguna yang sedang login berdasarkan akun_id.
// Parameter: akunId (number/string). Mengembalikan objek profil akun atau melempar galat 404.
const ambilProfilSaya = async (akunId) => {
  const akun = await authRepo.cariProfilBerdasarkanId(akunId);
  if (!akun) {
    throw buatGalat(404, 'Akun tidak ditemukan');
  }
  return akun;
};

// Memverifikasi password lama, memvalidasi password baru, lalu memperbarui password dan menerbitkan token baru.
// Parameter: akunId (number/string), passwordLamaMentah (string), passwordBaruMentah (string). Mengembalikan { token }.
const prosesGantiPassword = async (akunId, passwordLamaMentah, passwordBaruMentah) => {
  const lama = typeof passwordLamaMentah === 'string' ? passwordLamaMentah : '';
  const baru = typeof passwordBaruMentah === 'string' ? passwordBaruMentah : '';

  if (!lama || !baru) {
    throw buatGalat(400, 'Password lama dan password baru wajib diisi');
  }
  if (baru.length < 8 || baru.length > 72) {
    throw buatGalat(400, 'Password baru harus 8–72 karakter');
  }
  if (baru === lama) {
    throw buatGalat(400, 'Password baru harus berbeda dari password lama');
  }

  const dataAkun = await authRepo.cariPasswordDanRole(akunId);
  const hashLama = dataAkun?.password;
  if (!hashLama || !(await bcrypt.compare(lama, hashLama))) {
    throw buatGalat(400, 'Password lama salah');
  }

  const hashBaru = await bcrypt.hash(baru, 10);
  const hasil = await authRepo.perbaruiPassword(akunId, hashBaru);
  const iat = hasil?.diganti_detik ? Number(hasil.diganti_detik) : null;

  return {
    token: buatToken({ akun_id: akunId, role: dataAkun.role }, iat),
  };
};

module.exports = {
  prosesLogin,
  ambilProfilSaya,
  prosesGantiPassword,
};

import api from './api';

/** Ganti password akun yang sedang login (semua role) */
export const gantiPassword = async (passwordLama, passwordBaru) => {
  const hasil = await api.patch('/auth/password', {
    password_lama: passwordLama,
    password_baru: passwordBaru,
  });
  return hasil.pesan;
};

export default { gantiPassword };

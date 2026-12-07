import api from "../../../shared/services/api";

/** Ganti password akun yang sedang login (semua role) */
export const gantiPassword = async (passwordLama, passwordBaru) => {
  const hasil = await api.patch("/auth/password", {
    password_lama: passwordLama,
    password_baru: passwordBaru,
  });

  //Token lama tidak berlaku , diberi token baru supaya tetap login. Perangkat lain harus login ulang.
  if (hasil.data?.token) {
    localStorage.setItem("token_alhamra", hasil.data.token);
  }
  return hasil.pesan;
};

export default { gantiPassword };

import api from '../../../shared/services/api';

/** (Pemilik) Daftar penghuni. status: 'aktif' | 'keluar' */
export const ambilDaftarPenghuni = async (status = 'aktif') => {
  const hasil = await api.get('/penghuni', { params: { status } });
  return hasil.data || [];
};

/** (Pemilik) Tambah penghuni baru -> { data: { email, password_sementara, ... }, pesan } */
export const tambahPenghuni = async (dataPenghuni) => {
  const hasil = await api.post('/penghuni', dataPenghuni);
  return { data: hasil.data, pesan: hasil.pesan };
};

/** (Pemilik) Pratinjau harga sewa untuk kamar, tanggal masuk, dan paket bayar (1/2/3/6 bulan) */
export const hitungTarif = async ({ kamar_id, tanggal_masuk, durasi_bulan }) => {
  const hasil = await api.get('/tarif/hitung', { params: { kamar_id, tanggal_masuk, durasi_bulan } });
  return hasil.data;
};

/** (Pemilik) Akhiri hunian: penghuni keluar, akun dinonaktifkan */
export const akhiriHunian = async (penghuniId, tanggalKeluar) => {
  const hasil = await api.patch(`/penghuni/${penghuniId}/keluar`, { tanggal_keluar: tanggalKeluar });
  return { data: hasil.data, pesan: hasil.pesan };
};

/** (Pemilik) Reset password penghuni -> password sementara baru */
export const resetPasswordPenghuni = async (penghuniId) => {
  const hasil = await api.post(`/penghuni/${penghuniId}/reset-password`);
  return { data: hasil.data, pesan: hasil.pesan };
};

export default { ambilDaftarPenghuni, tambahPenghuni, hitungTarif, akhiriHunian, resetPasswordPenghuni };

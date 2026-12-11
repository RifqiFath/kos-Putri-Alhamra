import api from '../../../shared/services/api';

/** Notifikasi milik akun yang sedang login -> { notifikasi: [...], jumlah_belum_dibaca } */
export const ambilNotifikasi = async () => {
  const hasil = await api.get('/notifikasi');
  return hasil.data || { notifikasi: [], jumlah_belum_dibaca: 0 };
};

export const tandaiNotifikasiDibaca = async (id) => {
  await api.patch(`/notifikasi/${id}/baca`);
};

export const tandaiSemuaNotifikasiDibaca = async () => {
  const hasil = await api.patch('/notifikasi/baca-semua');
  return hasil.pesan;
};

export default { ambilNotifikasi, tandaiNotifikasiDibaca, tandaiSemuaNotifikasiDibaca };

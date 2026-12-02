import api from './api';

// Semua endpoint sudah dibatasi backend ke akun yang sedang login.
// Bentuk notifikasi: { id, judul, pesan, tipe, is_read, created_at }
// tipe: 'tagihan' | 'laporan' | 'pekerjaan' | 'umum'

export const ambilNotifikasi = async (limit = 10) => {
  const res = await api.get('/notifikasi', { params: { limit } });
  return Array.isArray(res.data) ? res.data : [];
};

export const ambilJumlahBelumDibaca = async () => {
  const res = await api.get('/notifikasi/belum-dibaca');
  return Number(res.data?.jumlah) || 0;
};

export const tandaiDibaca = async (id) => {
  const res = await api.patch(`/notifikasi/${id}/baca`);
  return res.data;
};

export const tandaiSemuaDibaca = async () => {
  const res = await api.patch('/notifikasi/baca-semua');
  return res.data;
};

import api from './api';

export const ambilDaftarKamar = async () => {
  const hasil = await api.get('/kamar');
  return (hasil.data || []).map((k) => ({
    id: k.kamar_id,
    nomor: k.nomor_kamar,
    tipe: k.tipe, // 'sendiri' | 'berdua'
    harga: Number(k.harga_bulanan),
    status: k.status, // 'kosong' | 'terisi' | 'perbaikan'
    lantai: k.lantai,
    fasilitas: k.fasilitas,
    penghuni: k.penghuni || [],
    laporanAktif: k.laporan_aktif || 0,
  }));
};

export default { ambilDaftarKamar };
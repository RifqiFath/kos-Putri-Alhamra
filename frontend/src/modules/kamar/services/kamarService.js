import api from '../../../shared/services/api';

//tipe kamar: 'sendiri' | 'berdua', ac: boolean, kapasitas: 1 | 2
const bacaTipe = (tipeAsli = '') => {
  const teks = String(tipeAsli).toLowerCase();
  const berdua = teks.includes('berdua');
  const ac = /(^|[^a-z])ac([^a-z]|$)/.test(teks) && !teks.includes('nonac') && !teks.includes('non ac');
  return { tipe: berdua ? 'berdua' : 'sendiri', ac, kapasitas: berdua ? 2 : 1 };
};

export const ambilDaftarKamar = async () => {
  const hasil = await api.get('/kamar');
  return (hasil.data || []).map((k) => ({
    id: k.kamar_id,
    nomor: k.nomor_kamar,
    ...bacaTipe(k.tipe), // tipe: 'sendiri' | 'berdua', ac: boolean, kapasitas: 1 | 2
    tipe_asli: k.tipe,
    harga: Number(k.harga_bulanan),
    status: k.status, // 'kosong' | 'terisi' | 'perbaikan'
    lantai: k.lantai,
    fasilitas: k.fasilitas,
    penghuni: k.penghuni || [],
    laporanAktif: k.laporan_aktif || 0,
  }));
};

export default { ambilDaftarKamar };

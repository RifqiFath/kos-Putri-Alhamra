import api from '../../../shared/services/api';
import { kompresFoto } from '../../../shared/utils/kompresFoto';

/*
 * Laporan kebersihan harian (petugas kebersihan mengirim foto per area,
 * pemilik & penjaga memantau).
 */

/** Checklist hari ini -> { tanggal, area: [{ kode, nama, selesai, dicek_pada, nama_petugas, foto, catatan }], jumlah_selesai, total_area } */
export const ambilChecklistHariIni = async () => {
  const hasil = await api.get('/kebersihan/hari-ini');
  return hasil.data;
};

/** Riwayat N hari terakhir -> { jumlah_hari, area, hari: [...], persen_selesai } */
export const ambilRiwayatKebersihan = async (jumlahHari = 7) => {
  const hasil = await api.get('/kebersihan/riwayat', { params: { hari: jumlahHari } });
  return hasil.data;
};

/**
 * Perkecil foto kamera HP (bisa 5-10 MB) jadi JPEG maks. 1600 px sebelum diunggah.
 * Kalau browser tidak bisa membaca formatnya, file asli yang dikirim.
 */
/** (Petugas kebersihan) Tandai area bersih + foto bukti. Kirim ulang = ganti foto. */
export const kirimLaporanArea = async (kodeArea, berkasFoto, catatan = '') => {
  const foto = await kompresFoto(berkasFoto);
  const formData = new FormData();
  formData.append('foto', foto, `${kodeArea}.jpg`);
  if (catatan.trim()) formData.append('catatan', catatan.trim());

  const hasil = await api.post(`/kebersihan/${kodeArea}`, formData, {
    headers: { 'Content-Type': undefined }, // biar browser mengisi multipart boundary
    timeout: 30000,
  });
  return { data: hasil.data, pesan: hasil.pesan };
};

/** (Petugas kebersihan) Batalkan tanda bersih hari ini (salah pencet) */
export const batalkanLaporanArea = async (kodeArea) => {
  const hasil = await api.delete(`/kebersihan/${kodeArea}`);
  return { data: hasil.data, pesan: hasil.pesan };
};

export default {
  ambilChecklistHariIni, ambilRiwayatKebersihan, kirimLaporanArea, batalkanLaporanArea, kompresFoto,
};

import api from './api';

/*
 * Layanan laporan kerusakan.
 * Data sekarang diambil dari backend (/api/v1/laporan), bukan localStorage.
 * Bentuk data dari backend diubah ke bentuk "tiket" yang sudah dipakai
 * komponen KartuTiketKerusakan & DaftarTiketKerusakan, jadi komponen tidak perlu diubah.
 */

// Foto dummy di database masih berupa path palsu (belum ada di Storage).
// Hanya tampilkan foto yang URL-nya benar-benar bisa dibuka.
const urlFotoValid = (url) => (url && /^(https?:|data:)/.test(url) ? url : null);

const angkaAtauNull = (nilai) =>
  nilai === null || nilai === undefined ? undefined : Number(nilai);

// Ubah 1 baris laporan dari backend ke bentuk tiket frontend
const keTiket = (l) => ({
  id: l.laporan_id,
  reporter_id: l.pelapor_id,
  nama_pelapor: l.nama_pelapor,
  nomor_kamar: l.nomor_kamar ? `Kamar ${l.nomor_kamar}` : 'Area bersama',
  lokasi_fasilitas: l.lokasi_detail || '-',
  judul_masalah: l.judul,
  deskripsi: l.deskripsi || '',
  foto_sebelum_url: urlFotoValid(l.foto_kerusakan),
  foto_sesudah_url: urlFotoValid(l.foto_hasil_perbaikan),
  kategori_ai: l.kategori || '',
  tingkat_urgensi: l.prioritas || '',
  skor_urgensi: angkaAtauNull(l.confidence),
  alasan_ai: null,
  status: l.status,
  catatan_teknisi: l.catatan_teknisi || null,
  nama_penjaga: l.nama_penjaga || null,
  penjaga_id: l.penjaga_id || null,
  status_pekerjaan: l.status_pekerjaan || null,
  biaya_realisasi: angkaAtauNull(l.biaya_realisasi) ?? null,
  created_at: l.created_at,
  updated_at: l.updated_at,
});

/**
 * Layanan Klasifikasi AI dari Backend FastAPI (via Backend FS).
 * Memprediksi kategori fasilitas dan tingkat urgensi berdasarkan deskripsi teks
 * dengan memanggil endpoint POST /api/v1/laporan/prediksi di backend.
 *
 * @param {string} deskripsi - Deskripsi teks masalah kerusakan
 * @param {string} lokasi - Lokasi fasilitas yang rusak (optional)
 * @returns {Promise<{kategori_ai: string, tingkat_urgensi: string, skor_urgensi: number, alasan_ai: string}>}
 */
export const klasifikasiKerusakanAI = async (deskripsi = '', lokasi = '') => {
  const teks = (deskripsi + ' ' + (lokasi || '')).toLowerCase();
  let hasilAI = null;
  try {
    hasilAI = await api.post('/laporan/prediksi', {
      judul: deskripsi || '',
      deskripsi: deskripsi || '',
    });
    if (hasilAI && hasilAI.sukses && hasilAI.data) {
      const { kategori, prioritas, confidence, versi_model } = hasilAI.data;
      const skor = Number(confidence) || 0;
      return {
        kategori_ai: kategori || 'furnitur',
        tingkat_urgensi: prioritas || 'rendah',
        skor_urgensi: isNaN(skor) ? 0.35 : skor,
        alasan_ai: null,
      };
    }
  } catch (err) {
    console.warn('Gagal memanggil layanan AI klasifikasi:', err.message);
  }
  return {
    kategori_ai: 'furnitur',
    tingkat_urgensi: 'rendah',
    skor_urgensi: 0.35,
    alasan_ai: 'Tidak dapat memuat model AI. Gunakan penilaian manual.',
  };
};

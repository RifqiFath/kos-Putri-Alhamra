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
 * Layanan Simulasi Klasifikasi AI (NLP Classifier Service)
 * Memprediksi kategori fasilitas dan tingkat urgensi berdasarkan deskripsi teks.
 *
 * @param {string} deskripsi - Deskripsi teks masalah kerusakan
 * @param {string} lokasi - Lokasi fasilitas yang rusak
 * @returns {Promise<{kategori_ai: string, tingkat_urgensi: string, skor_urgensi: number, alasan_ai: string}>}
 */
export const klasifikasiKerusakanAI = async (deskripsi = '', lokasi = '') => {
  // Beri latensi halus simulasi jaringan / inferensi model AI (300ms)
  await new Promise((resolve) => setTimeout(resolve, 350));

  const teks = (deskripsi + ' ' + lokasi).toLowerCase();

  // 1. Deteksi Kategori
  let kategori = 'furnitur';
  let bobotKategori = {
    plumbing: 0,
    listrik: 0,
    furnitur: 0,
    kebersihan: 0,
  };

  const kataPlumbing = [
    'bocor', 'kran', 'wastafel', 'air', 'mampet', 'saluran', 'pipa',
    'wc', 'kloset', 'got', 'comberan', 'rembes', 'keran', 'shower',
    'pembuangan', 'genangan', 'meluap',
  ];
  const kataListrik = [
    'listrik', 'lampu', 'padam', 'mati', 'stopkontak', 'colokan', 'kabel',
    'korslet', 'konsleting', 'percikan', 'api', 'asap', 'hangus', 'saklar',
    'bohlam', 'mcb', 'sekring', 'terbakar', 'tegangan', 'setrum',
  ];
  const kataFurnitur = [
    'pintu', 'lemari', 'kasur', 'ranjang', 'meja', 'kursi', 'engsel',
    'jendela', 'kunci', 'gagang', 'patah', 'rusak', 'baut', 'sekrup',
    'dinding', 'keramik', 'plafon', 'miring', 'ambruk', 'renggang',
  ];
  const kataKebersihan = [
    'sampah', 'bau', 'kotor', 'bangkai', 'debu', 'lumut', 'belatung',
    'lalat', 'kecoa', 'tikus', 'jorok', 'berlendir', 'jamur',
  ];

  kataPlumbing.forEach((k) => {
    if (teks.includes(k)) bobotKategori.plumbing += 1.5;
  });
  kataListrik.forEach((k) => {
    if (teks.includes(k)) bobotKategori.listrik += 2;
  });
  kataFurnitur.forEach((k) => {
    if (teks.includes(k)) bobotKategori.furnitur += 1.2;
  });
  kataKebersihan.forEach((k) => {
    if (teks.includes(k)) bobotKategori.kebersihan += 1.3;
  });

  const entriTertinggi = Object.entries(bobotKategori).sort(
    (a, b) => b[1] - a[1]
  )[0];

  if (entriTertinggi && entriTertinggi[1] > 0) {
    kategori = entriTertinggi[0];
  }

  // 2. Deteksi Urgensi & Skor
  let urgensi = 'rendah';
  let skor = 0.35;
  let alasan = 'Kerusakan minor pada perabot atau fasilitas non-vital, dapat dijadwalkan secara berkala.';

  const kataBahayaKritis = [
    'api', 'asap', 'hangus', 'korslet', 'konsleting', 'kebakaran',
    'terbakar', 'setrum', 'tersetrum', 'banjir', 'meluap', 'mampet total',
    'pecah', 'ambruk', 'bau gas', 'darurat', 'bahaya',
  ];

  const kataUrgensiSedang = [
    'bocor', 'mati', 'padam', 'gelap', 'menetes', 'rembes', 'bau busuk',
    'bau menyengat', 'buntu', 'licin', 'tidak bisa dipakai', 'macet',
  ];

  const mengandungKritis = kataBahayaKritis.some((k) => teks.includes(k));
  const mengandungSedang = kataUrgensiSedang.some((k) => teks.includes(k));

  if (mengandungKritis) {
    urgensi = 'tinggi';
    skor = Number((0.85 + Math.random() * 0.14).toFixed(2));
    alasan =
      'Indikasi bahaya keselamatan atau kerusakan struktural parah (kebocoran meluap/kelistrikan berisiko). Membutuhkan tindakan secepatnya.';
  } else if (mengandungSedang) {
    urgensi = 'sedang';
    skor = Number((0.55 + Math.random() * 0.2).toFixed(2));
    alasan =
      'Mengganggu kenyamanan aktivitas harian penghuni namun belum berisiko membahayakan keselamatan.';
  } else {
    urgensi = 'rendah';
    skor = Number((0.25 + Math.random() * 0.18).toFixed(2));
    alasan =
      'Kerusakan kategori ringan. Dapat ditangani dalam jadwal pemeliharaan rutin penjaga kos.';
  }

  return {
    kategori_ai: kategori,
    tingkat_urgensi: urgensi,
    skor_urgensi: skor,
    alasan_ai: alasan,
  };
};

/**
 * Mengambil daftar laporan.
 * Penghuni otomatis hanya mendapat laporannya sendiri (diatur backend).
 */
export const ambilSemuaTiket = async (filter = {}) => {
  const params = {};
  if (filter.status) params.status = filter.status.toLowerCase();

  const hasil = await api.get('/laporan', { params });
  let daftar = (hasil.data || []).map(keTiket);

  if (filter.kategori) {
    daftar = daftar.filter((t) => t.kategori_ai.toLowerCase() === filter.kategori.toLowerCase());
  }
  if (filter.urgensi) {
    daftar = daftar.filter((t) => t.tingkat_urgensi.toLowerCase() === filter.urgensi.toLowerCase());
  }
  return daftar;
};

/**
 * Mengambil satu laporan berdasarkan ID
 */
export const ambilTiketBerdasarkanId = async (id) => {
  const hasil = await api.get(`/laporan/${id}`);
  return hasil.data ? keTiket(hasil.data) : null;
};

/**
 * Upload satu foto laporan ke backend (lalu disimpan backend ke Supabase Storage).
 * @param {number} id - ID laporan
 * @param {File|Blob|string} foto - berkas, atau data URL hasil FileReader
 * @param {'kerusakan'|'hasil_perbaikan'} jenis
 */
export const unggahFotoLaporan = async (id, foto, jenis = 'kerusakan') => {
  let berkas = foto;
  if (typeof foto === 'string') {
    // data URL -> Blob (form di frontend menyimpan foto sebagai data URL untuk pratinjau)
    berkas = await (await fetch(foto)).blob();
  }
  const ekstensi = (berkas.type || 'image/jpeg').split('/')[1] || 'jpg';

  const formData = new FormData();
  formData.append('jenis', jenis);
  formData.append('foto', berkas, `${jenis}.${ekstensi}`);

  // Content-Type dikosongkan supaya browser mengisi multipart/form-data + boundary sendiri
  const hasil = await api.post(`/laporan/${id}/foto`, formData, {
    headers: { 'Content-Type': undefined },
    timeout: 30000,
  });
  return hasil.data; // { foto_id, url, jenis, created_at }
};

/**
 * Membuat laporan kerusakan baru
 * (foto kondisi awal diunggah ke Supabase Storage setelah laporan tersimpan)
 */
export const buatTiketBaru = async (dataInput) => {
  // Klasifikasi sementara memakai simulasi kata kunci, nanti diganti model AI dari backend
  let hasilAI = null;
  if (!dataInput.kategori_ai || !dataInput.tingkat_urgensi) {
    hasilAI = await klasifikasiKerusakanAI(dataInput.deskripsi, dataInput.lokasi_fasilitas);
  }

  const hasil = await api.post('/laporan', {
    judul: dataInput.judul_masalah,
    deskripsi: dataInput.deskripsi,
    lokasi_detail: dataInput.lokasi_fasilitas,
    kategori: dataInput.kategori_ai || hasilAI?.kategori_ai,
    prioritas: dataInput.tingkat_urgensi || hasilAI?.tingkat_urgensi,
    confidence: hasilAI?.skor_urgensi ?? null,
    versi_model: 'simulasi-frontend',
  });
  const tiket = keTiket(hasil.data);

  // Upload foto kondisi awal (kalau ada) setelah laporan tersimpan
  if (dataInput.foto_sebelum_url) {
    try {
      const foto = await unggahFotoLaporan(tiket.id, dataInput.foto_sebelum_url, 'kerusakan');
      tiket.foto_sebelum_url = foto.url;
    } catch (galat) {
      // Laporan tetap tersimpan walaupun foto gagal
      console.warn('Foto kondisi awal gagal diunggah:', galat.message);
      tiket.peringatan_foto = galat.message;
    }
  }
  return tiket;
};

/**
 * Memperbarui status laporan oleh Penjaga (Staff) / Pemilik (Owner)
 */
export const perbaruiStatusTiket = async (id, statusBaru, pembaruanTambahan = {}) => {
  const hasil = await api.patch(`/laporan/${id}/status`, {
    status: statusBaru,
    catatan: pembaruanTambahan.catatan_teknisi || null,
    biaya_realisasi: pembaruanTambahan.biaya_realisasi || null,
  });
  const tiket = keTiket(hasil.data);

  // Foto hasil perbaikan baru (data URL dari input file) -> upload ke Storage
  const fotoBaru = pembaruanTambahan.foto_sesudah_url;
  if (fotoBaru && fotoBaru.startsWith('data:')) {
    try {
      const foto = await unggahFotoLaporan(id, fotoBaru, 'hasil_perbaikan');
      tiket.foto_sesudah_url = foto.url;
    } catch (galat) {
      console.warn('Foto hasil perbaikan gagal diunggah:', galat.message);
      tiket.peringatan_foto = galat.message;
    }
  }
  return tiket;
};

/**
 * (Pemilik) Mengambil daftar penjaga beserta jumlah tugas yang belum selesai
 */
export const ambilDaftarPenjaga = async () => {
  const hasil = await api.get('/laporan/penjaga');
  return hasil.data || [];
};

/**
 * (Pemilik) Menugaskan laporan ke seorang penjaga
 */
export const tugaskanKePenjaga = async (id, penjagaId) => {
  const hasil = await api.patch(`/laporan/${id}/tugaskan`, { penjaga_id: penjagaId });
  return { tiket: keTiket(hasil.data), pesan: hasil.pesan };
};

/**
 * Dulu dipakai untuk mengosongkan data localStorage.
 * Sekarang data ada di database, jadi fungsi ini tidak melakukan apa-apa.
 */
export const resetDataTiketKeAwal = () => [];

export default {
  ambilSemuaTiket,
  ambilTiketBerdasarkanId,
  buatTiketBaru,
  perbaruiStatusTiket,
  ambilDaftarPenjaga,
  tugaskanKePenjaga,
  unggahFotoLaporan,
  klasifikasiKerusakanAI,
  resetDataTiketKeAwal,
};

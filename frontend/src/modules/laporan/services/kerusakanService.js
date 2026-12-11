import api from '../../../shared/services/api';
import { kompresFoto } from '../../../shared/utils/kompresFoto';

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
  foto_proses_url: urlFotoValid(l.foto_proses), // saat dikerjakan (opsional)
  foto_sesudah_url: urlFotoValid(l.foto_hasil_perbaikan),
  kategori_ai: l.kategori || '',
  tingkat_urgensi: l.prioritas || '',
  skor_urgensi: angkaAtauNull(l.confidence),
  alasan_ai: null,
  status: l.status,
  // Tebakan asli model AI (kategori di atas bisa sudah dikoreksi pemilik/penjaga)
  kategori_prediksi_ai: l.kategori_ai || null,
  prioritas_prediksi_ai: l.prioritas_ai || null,
  versi_model: l.versi_model || null,
  kategori_dikoreksi: Boolean(l.kategori_dikoreksi),
  // Pemilik sudah memeriksa & menerima hasil perbaikan (null = belum)
  hasil_diterima_pada: l.hasil_diterima_pada || null,
  // Tebakan AI kurang yakin / hasil simulasi: pemilik atau penjaga perlu mengonfirmasi
  perlu_ditinjau: Boolean(l.perlu_ditinjau),
  // Alasan ditolak (dari penjaga) atau dibatalkan (dari pelapor)
  alasan_penutupan: l.alasan_penutupan || null,
  riwayat: l.riwayat || null, // hanya ada di detail
  catatan_teknisi: l.catatan_teknisi || null,
  nama_penjaga: l.nama_penjaga || null,
  penjaga_id: l.penjaga_id || null,
  status_pekerjaan: l.status_pekerjaan || null,
  biaya_realisasi: angkaAtauNull(l.biaya_realisasi) ?? null,
  created_at: l.created_at,
  updated_at: l.updated_at,
});

/**
 * Klasifikasi kerusakan oleh model AI (lewat backend: POST /laporan/prediksi).
 * Kalau layanan AI sedang mati, otomatis memakai perkiraan kata kunci di browser.
 *
 * @returns {Promise<{kategori_ai, tingkat_urgensi, skor_urgensi, alasan_ai, versi_model, sumber: 'ai'|'simulasi'}>}
 */
export const klasifikasiKerusakanAI = async (deskripsi = '', lokasi = '', judul = '') => {
  try {
    const hasil = await api.post('/laporan/prediksi', { judul, deskripsi }, { timeout: 15000 });
    const d = hasil.data;
    return {
      kategori_ai: d.kategori, // null = AI belum bisa menentukan (dipilih pemilik nanti)
      tingkat_urgensi: d.prioritas,
      perlu_ditinjau: Boolean(d.perlu_ditinjau),
      skor_urgensi: d.confidence ?? undefined,
      alasan_ai: d.alasan || null,
      versi_model: d.versi_model,
      sumber: 'ai',
    };
  } catch (galat) {
    // 503 = layanan AI mati / belum disambung. Tetap beri perkiraan supaya form bisa dipakai.
    console.warn('Model AI tidak tersedia, memakai perkiraan kata kunci:', galat.message);
    return { ...klasifikasiSimulasi(deskripsi, lokasi), sumber: 'simulasi' };
  }
};

/**
 * Cadangan: perkiraan kategori & urgensi berdasarkan kata kunci (bukan model AI).
 * Dipakai hanya kalau layanan AI tidak bisa dihubungi.
 */
export const klasifikasiSimulasi = (deskripsi = '', lokasi = '') => {
  const teks = (deskripsi + ' ' + lokasi).toLowerCase();

  // 1. Deteksi Kategori (tidak ada kata kunci yang cocok -> Lain-lain)
  let kategori = 'lainnya';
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
    alasan =
      'Indikasi bahaya keselamatan atau kerusakan struktural parah (kebocoran meluap/kelistrikan berisiko). Membutuhkan tindakan secepatnya.';
  } else if (mengandungSedang) {
    urgensi = 'sedang';
    alasan =
      'Mengganggu kenyamanan aktivitas harian penghuni namun belum berisiko membahayakan keselamatan.';
  } else {
    urgensi = 'rendah';
    alasan =
      'Kerusakan kategori ringan. Dapat ditangani dalam jadwal pemeliharaan rutin penjaga kos.';
  }

  return {
    kategori_ai: kategori,
    tingkat_urgensi: urgensi,
    skor_urgensi: undefined, // bukan model, jadi tidak ada skor keyakinan
    alasan_ai: alasan,
    versi_model: 'simulasi-frontend',
  };
};

/** (Pemilik) Status sambungan layanan AI -> { tersambung, pesan } */
export const cekStatusAI = async () => {
  const hasil = await api.get('/laporan/ai/status');
  return hasil.data;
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
 * Mengambil satu laporan berdasarkan ID, lengkap dengan timeline (riwayat)
 */
export const ambilTiketBerdasarkanId = async (id) => {
  const hasil = await api.get(`/laporan/${id}`);
  return hasil.data ? keTiket(hasil.data) : null;
};

/** (Penghuni) Ubah judul / deskripsi / lokasi selama laporan masih menunggu */
export const editTiket = async (id, { judul_masalah, deskripsi, lokasi_fasilitas }) => {
  const hasil = await api.patch(`/laporan/${id}`, {
    judul: judul_masalah,
    deskripsi,
    lokasi_detail: lokasi_fasilitas,
  }, { timeout: 20000 }); // bisa memanggil AI lagi
  return { tiket: keTiket(hasil.data), pesan: hasil.pesan };
};

/** (Penghuni) Batalkan laporan yang masih menunggu */
export const batalkanTiket = async (id, alasan = '') => {
  const hasil = await api.patch(`/laporan/${id}/batal`, { alasan });
  return { tiket: keTiket(hasil.data), pesan: hasil.pesan };
};

/** (Pemilik) Periksa hasil perbaikan: keputusan 'terima' atau 'ulang' (catatan wajib untuk 'ulang') */
export const periksaHasilTiket = async (id, keputusan, catatan = '') => {
  const hasil = await api.patch(`/laporan/${id}/hasil`, { keputusan, catatan });
  return { tiket: keTiket(hasil.data), pesan: hasil.pesan };
};

/** (Pemilik, Penjaga) Betulkan kategori / prioritas hasil tebakan AI */
export const koreksiKategoriTiket = async (id, { kategori, prioritas, catatan }) => {
  const hasil = await api.patch(`/laporan/${id}/kategori`, { kategori, prioritas, catatan });
  return { tiket: keTiket(hasil.data), pesan: hasil.pesan };
};

/** (Pemilik, Penjaga) Tebakan AI sudah benar: hapus tanda "perlu ditinjau" */
export const konfirmasiKategoriTiket = async (id, catatan = '') => {
  const hasil = await api.patch(`/laporan/${id}/tinjau`, { catatan });
  return { tiket: keTiket(hasil.data), pesan: hasil.pesan };
};

/**
 * Upload satu foto laporan ke backend (lalu disimpan backend ke Supabase Storage).
 * @param {number} id - ID laporan
 * @param {File|Blob|string} foto - berkas, atau data URL hasil FileReader
 * @param {'kerusakan'|'proses'|'hasil_perbaikan'} jenis
 */
export const unggahFotoLaporan = async (id, foto, jenis = 'kerusakan') => {
  let berkas = foto;
  if (typeof foto === 'string') {
    // data URL -> Blob (form di frontend menyimpan foto sebagai data URL untuk pratinjau)
    berkas = await (await fetch(foto)).blob();
  }
  berkas = await kompresFoto(berkas); // maks 1600 px, JPEG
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
  // Backend memanggil model AI sendiri saat menyimpan (hasil pratinjau sudah ada di cache-nya).
  // Nilai di bawah hanya cadangan kalau layanan AI mati; backend mencatatnya sebagai simulasi.
  const cadangan = dataInput.kategori_ai && dataInput.tingkat_urgensi
    ? { kategori_ai: dataInput.kategori_ai, tingkat_urgensi: dataInput.tingkat_urgensi, skor_urgensi: dataInput.skor_urgensi }
    : klasifikasiSimulasi(dataInput.deskripsi, dataInput.lokasi_fasilitas);

  const hasil = await api.post('/laporan', {
    judul: dataInput.judul_masalah,
    deskripsi: dataInput.deskripsi,
    lokasi_detail: dataInput.lokasi_fasilitas,
    ...(dataInput.kamar_id ? { kamar_id: Number(dataInput.kamar_id) } : {}), // penjaga memilih kamar
    kategori: cadangan.kategori_ai,
    prioritas: cadangan.tingkat_urgensi,
    confidence: cadangan.skor_urgensi ?? null,
  }, { timeout: 20000 });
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
    alasan: pembaruanTambahan.alasan || undefined, // wajib kalau statusBaru = 'ditolak'
  });
  const tiket = keTiket(hasil.data);

  // Foto baru (data URL dari input file) -> upload ke Storage.
  // Status diproses -> foto 'proses' (saat dikerjakan); status selesai -> foto 'hasil_perbaikan'.
  const fotoBaru = pembaruanTambahan.foto_sesudah_url;
  if (fotoBaru && fotoBaru.startsWith('data:')) {
    const jenis = statusBaru === 'selesai' ? 'hasil_perbaikan' : 'proses';
    try {
      const foto = await unggahFotoLaporan(id, fotoBaru, jenis);
      if (jenis === 'proses') tiket.foto_proses_url = foto.url;
      else tiket.foto_sesudah_url = foto.url;
    } catch (galat) {
      console.warn('Foto gagal diunggah:', galat.message);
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
/** (Pemilik, Penjaga) Data grafik laporan per kategori. bulan: 3 | 6 | 12 | null (semua) */
export const ambilRingkasanLaporan = async (bulan = null) => {
  const hasil = await api.get('/laporan/ringkasan', { params: bulan ? { bulan } : {} });
  return hasil.data;
};

export const resetDataTiketKeAwal = () => [];

export default {
  ambilSemuaTiket,
  ambilTiketBerdasarkanId,
  buatTiketBaru,
  perbaruiStatusTiket,
  ambilDaftarPenjaga,
  tugaskanKePenjaga,
  editTiket,
  batalkanTiket,
  koreksiKategoriTiket,
  unggahFotoLaporan,
  klasifikasiKerusakanAI,
  klasifikasiSimulasi,
  cekStatusAI,
  resetDataTiketKeAwal,
};

const prediksiRepository = require('./prediksi.repository');
const { prediksiPerpanjangan, cekStatusAI } = require('../../services/aiService');

// Batas maksimal penghuni per batch sesuai kontrak endpoint POST /api/v1/prediksi pada FastAPI AI
const UKURAN_BATCH_AI = 100;

/**
 * Memetakan satu baris profil fitur penghuni dari database ke format payload AI Service.
 * @param {Object} p - Baris fitur penghuni dari prediksi.repository.
 * @returns {Object} Item penghuni yang sesuai skema PenghuniPrediksi.
 */
const bangunPayloadPenghuni = (p) => ({
  id: String(p.penghuni_id),
  durasi_hunian: p.durasi_hunian === null || p.durasi_hunian === undefined ? null : Number(p.durasi_hunian),
  telat_bayar: p.telat_bayar === null || p.telat_bayar === undefined ? null : Number(p.telat_bayar),
  total_keluhan: p.total_keluhan === null || p.total_keluhan === undefined ? null : Number(p.total_keluhan),
  sisa_hari_kontrak: p.sisa_hari_kontrak === null || p.sisa_hari_kontrak === undefined ? null : Number(p.sisa_hari_kontrak),
  rata_hari_telat: Number(p.rata_hari_telat) || 0,
  rata_hari_penyelesaian: Number(p.rata_hari_penyelesaian) || 0,
  tipe_kamar: p.tipe_kamar || 'NonAC',
  harga_sewa: Number(p.harga_sewa) || 800000,
  jumlah_perpanjangan_sebelumnya: Number(p.jumlah_perpanjangan_sebelumnya) || 0,
});

/**
 * Mengambil fitur penghuni aktif, memanggil layanan prediksi AI (per batch maks 100 penghuni),
 * lalu menggabungkan skor risiko beserta ringkasannya untuk halaman analitik pemilik.
 * Jika layanan AI tidak tersedia, tetap mengembalikan daftar penghuni dengan status ai_tersedia: false.
 * @returns {Promise<Object>} Objek respons berisi status AI, versi model, ringkasan, dan daftar penghuni.
 */
const ambilPrediksiRetensi = async () => {
  const [penghuniAktif, statusAI] = await Promise.all([
    prediksiRepository.ambilFiturPenghuniAktif(),
    cekStatusAI(),
  ]);

  const diperbaruiPada = new Date().toISOString();

  if (penghuniAktif.length === 0) {
    return {
      ai_tersedia: statusAI.tersambung,
      pesan_ai: statusAI.tersambung
        ? 'Layanan AI aktif, belum ada penghuni aktif untuk dianalisis'
        : statusAI.pesan,
      versi_model: null,
      diperbarui_pada: diperbaruiPada,
      ringkasan: {
        total_penghuni: 0,
        tinggi: 0,
        sedang: 0,
        rendah: 0,
        data_kurang: 0,
      },
      daftar: [],
    };
  }

  const payload = penghuniAktif.map(bangunPayloadPenghuni);
  const hasilMap = new Map();
  let versiModel = null;
  let semuaBatchBerhasil = true;

  for (let i = 0; i < payload.length; i += UKURAN_BATCH_AI) {
    const batch = payload.slice(i, i + UKURAN_BATCH_AI);
    const responBatch = await prediksiPerpanjangan(batch);
    if (!responBatch) {
      semuaBatchBerhasil = false;
      break;
    }
    if (!versiModel && responBatch.versi_model) {
      versiModel = responBatch.versi_model;
    }
    for (const item of responBatch.hasil) {
      hasilMap.set(String(item.id), item);
    }
  }

  // Fallback ramah jika layanan AI mati / timeout / 401 agar UI tidak blank atau crash
  if (!semuaBatchBerhasil) {
    const daftarFallback = penghuniAktif.map((p) => ({
      penghuni_id: p.penghuni_id,
      hunian_id: p.hunian_id,
      nama: p.nama,
      nomor_kamar: p.nomor_kamar,
      tipe_kamar: p.tipe_kamar,
      harga_sewa: Number(p.harga_sewa) || 0,
      tanggal_masuk: p.tanggal_masuk,
      tanggal_keluar: p.tanggal_keluar,
      durasi_hunian: p.durasi_hunian === null ? null : Number(p.durasi_hunian),
      telat_bayar: Number(p.telat_bayar) || 0,
      rata_hari_telat: Number(p.rata_hari_telat) || 0,
      total_keluhan: Number(p.total_keluhan) || 0,
      rata_hari_penyelesaian: Number(p.rata_hari_penyelesaian) || 0,
      sisa_hari_kontrak: p.sisa_hari_kontrak === null ? null : Number(p.sisa_hari_kontrak),
      jumlah_perpanjangan_sebelumnya: Number(p.jumlah_perpanjangan_sebelumnya) || 0,
      skor_risiko: null,
      risiko: 'tidak_tersedia',
      perlu_ditinjau: false,
      data_lengkap: p.durasi_hunian !== null && p.sisa_hari_kontrak !== null,
      faktor_risiko: [],
    }));

    return {
      ai_tersedia: false,
      pesan_ai: !statusAI.tersambung
        ? statusAI.pesan
        : 'Layanan prediksi AI tidak merespons saat ini. Data penghuni tetap ditampilkan tanpa skor risiko.',
      versi_model: null,
      diperbarui_pada: diperbaruiPada,
      ringkasan: {
        total_penghuni: daftarFallback.length,
        tinggi: 0,
        sedang: 0,
        rendah: 0,
        data_kurang: 0,
      },
      daftar: daftarFallback,
    };
  }

  const ringkasan = {
    total_penghuni: penghuniAktif.length,
    tinggi: 0,
    sedang: 0,
    rendah: 0,
    data_kurang: 0,
  };

  const daftar = penghuniAktif.map((p) => {
    const prediksi = hasilMap.get(String(p.penghuni_id));
    const risiko = prediksi?.risiko || 'data_kurang';
    const skorRisiko = prediksi?.skor_risiko ?? null;
    const perluDitinjau = prediksi?.perlu_ditinjau === true;
    const dataLengkap = prediksi ? prediksi.data_lengkap === true : false;

    if (risiko === 'tinggi') ringkasan.tinggi += 1;
    else if (risiko === 'sedang') ringkasan.sedang += 1;
    else if (risiko === 'rendah') ringkasan.rendah += 1;
    else ringkasan.data_kurang += 1;

    return {
      penghuni_id: p.penghuni_id,
      hunian_id: p.hunian_id,
      nama: p.nama,
      nomor_kamar: p.nomor_kamar,
      tipe_kamar: p.tipe_kamar,
      harga_sewa: Number(p.harga_sewa) || 0,
      tanggal_masuk: p.tanggal_masuk,
      tanggal_keluar: p.tanggal_keluar,
      durasi_hunian: p.durasi_hunian === null ? null : Number(p.durasi_hunian),
      telat_bayar: Number(p.telat_bayar) || 0,
      rata_hari_telat: Number(p.rata_hari_telat) || 0,
      total_keluhan: Number(p.total_keluhan) || 0,
      rata_hari_penyelesaian: Number(p.rata_hari_penyelesaian) || 0,
      sisa_hari_kontrak: p.sisa_hari_kontrak === null ? null : Number(p.sisa_hari_kontrak),
      jumlah_perpanjangan_sebelumnya: Number(p.jumlah_perpanjangan_sebelumnya) || 0,
      skor_risiko: skorRisiko,
      risiko,
      perlu_ditinjau: perluDitinjau,
      data_lengkap: dataLengkap,
      faktor_risiko: Array.isArray(prediksi?.faktor_risiko) ? prediksi.faktor_risiko : [],
    };
  });

  // Urutkan skor risiko tertinggi ke terendah; data_kurang / null diletakkan di bagian bawah
  daftar.sort((a, b) => {
    const aKurang = a.risiko === 'data_kurang' || a.skor_risiko === null;
    const bKurang = b.risiko === 'data_kurang' || b.skor_risiko === null;
    if (aKurang !== bKurang) return aKurang ? 1 : -1;
    if (!aKurang && !bKurang && b.skor_risiko !== a.skor_risiko) {
      return b.skor_risiko - a.skor_risiko;
    }
    return String(a.nomor_kamar || '').localeCompare(String(b.nomor_kamar || ''), 'id', { numeric: true });
  });

  return {
    ai_tersedia: true,
    pesan_ai: 'Prediksi retensi penghuni berhasil dimuat dari layanan AI',
    versi_model: versiModel || 'prediksi-v2',
    diperbarui_pada: diperbaruiPada,
    ringkasan,
    daftar,
  };
};

module.exports = {
  ambilPrediksiRetensi,
};

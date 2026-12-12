// Penghubung ke layanan AI milik tim AI (FastAPI: klasifikasi LinearSVC + chatbot RAG Gemini).
//
// Kontrak (lihat docs/ai-service.md di branch model-production):
//   POST {AI_SERVICE_URL}/api/v1/laporan   header X-API-Key
//        body { teks } -> { kategori, urgensi, keyakinan, perlu_ditinjau, versi_model }
//        kategori: air | listrik | furnitur | kebersihan | lainnya
//   POST {AI_SERVICE_URL}/api/v1/chat      body { pesan, riwayat, konteks_dinamis? } -> { jawaban, sumber, ditolak }
//   POST {AI_SERVICE_URL}/api/v1/prediksi  body { penghuni: [...] } -> { hasil: [...], versi_model }
//   POST {AI_SERVICE_URL}/api/v1/notifikasi/kirim body { jenis, target, judul, pesan, tautan_path?, kunci_dedup?, foto_url? }
//   GET  {AI_SERVICE_URL}/health
// Nama lama juga tetap diterima: prioritas, confidence, skor.
//
// .env backend:
//   AI_SERVICE_URL=https://...           (tanpa garis miring di akhir)
//   AI_SERVICE_KEY=<sama dengan di layanan AI>
//   AI_SERVICE_TIMEOUT_MS=10000          (opsional, klasifikasi)
//   AI_CHAT_TIMEOUT_MS=30000             (opsional, chatbot RAG lebih lama)
//   AI_PREDIKSI_TIMEOUT_MS=30000         (opsional, prediksi retensi batch)

const PRIORITAS_VALID = ['rendah', 'sedang', 'tinggi', 'darurat'];
const KATEGORI_SISTEM = ['plumbing', 'listrik', 'furnitur', 'kebersihan', 'lainnya'];
// Nama kategori dari model AI -> nama kategori di sistem kita (model memakai 'air', sistem memakai 'plumbing').
// Kategori di luar daftar ini menjadi null dan laporan wajib ditinjau.
const PETA_KATEGORI = {
  air: 'plumbing', plumbing: 'plumbing', listrik: 'listrik', furnitur: 'furnitur',
  kebersihan: 'kebersihan', lainnya: 'lainnya',
};
const BATAS_TIMEOUT = Number(process.env.AI_SERVICE_TIMEOUT_MS) || 10000;

// Cache singkat: teks yang sama (pratinjau saat mengetik lalu disimpan) tidak memanggil layanan klasifikasi AI dua kali
const CACHE_MAKS = 200;
const CACHE_UMUR_MS = 10 * 60 * 1000;
const cache = new Map(); // teks -> { hasil, waktu }

// Normalisasi teks laporan menjadi kunci cache (hapus spasi berlebih dan ubah ke huruf kecil).
const kunciCache = (teks) => teks.trim().replace(/\s+/g, ' ').toLowerCase();

// Ambil hasil klasifikasi dari cache jika masih dalam batas umur CACHE_UMUR_MS; kembalikan null jika tidak ada atau kedaluwarsa.
const ambilCache = (teks) => {
  const k = kunciCache(teks);
  const isi = cache.get(k);
  if (!isi) return null;
  if (Date.now() - isi.waktu > CACHE_UMUR_MS) {
    cache.delete(k);
    return null;
  }
  return isi.hasil;
};

// Simpan hasil klasifikasi ke cache memori; jika penuh, hapus entri paling lama terlebih dahulu.
const simpanCache = (teks, hasil) => {
  if (cache.size >= CACHE_MAKS) cache.delete(cache.keys().next().value); // buang yang paling lama
  cache.set(kunciCache(teks), { hasil, waktu: Date.now() });
};

// Rapikan jawaban mentah dari layanan AI supaya selalu cocok dengan kolom & CHECK di database.
// Kategori yang tidak dikenal menjadi null dan laporan wajib ditinjau manusia; kembalikan null jika format tidak valid.
const rapikanHasil = (mentah) => {
  if (!mentah || typeof mentah !== 'object') return null;

  const kategoriAsli = String(mentah.kategori || '').trim().toLowerCase();
  const kategori = PETA_KATEGORI[kategoriAsli] || null;
  const prioritas = String(mentah.prioritas || mentah.urgensi || '').trim().toLowerCase();
  if (!kategoriAsli || !PRIORITAS_VALID.includes(prioritas)) return null;

  let confidence = Number(mentah.keyakinan ?? mentah.confidence ?? mentah.skor);
  if (!Number.isFinite(confidence)) confidence = null;
  else if (confidence > 1 && confidence <= 100) confidence /= 100; // dikirim dalam persen
  if (confidence !== null) confidence = Math.min(Math.max(confidence, 0), 1);

  return {
    kategori,
    prioritas,
    confidence: confidence === null ? null : Number(confidence.toFixed(3)),
    perlu_ditinjau: mentah.perlu_ditinjau === true || kategori === null,
    versi_model: String(mentah.versi_model || 'ai-service').slice(0, 20),
    alasan: typeof mentah.alasan === 'string' ? mentah.alasan.slice(0, 500) : null,
  };
};

// Ambil konfigurasi URL dan API key layanan AI dari environment variable.
const konfigurasi = () => {
  const url = (process.env.AI_SERVICE_URL || '').replace(/\/+$/, '');
  const apiKey = process.env.AI_SERVICE_KEY;
  return { url, apiKey };
};

/**
 * Klasifikasi teks laporan. Mengembalikan null kalau layanan AI tidak bisa dipakai,
 * supaya laporan tetap bisa disimpan (pakai hasil simulasi dari frontend).
 */
const prediksiLaporan = async (teks) => {
  const { url, apiKey } = konfigurasi();
  if (!url) return null;
  if (!apiKey) {
    console.warn('AI_SERVICE_KEY belum diisi di .env, layanan AI tidak dipanggil');
    return null;
  }

  const tersimpan = ambilCache(teks);
  if (tersimpan) return tersimpan;

  try {
    const res = await fetch(`${url}/api/v1/laporan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({ teks }),
      signal: AbortSignal.timeout(BATAS_TIMEOUT),
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error('API key ditolak layanan AI (cek AI_SERVICE_KEY di kedua sisi)');
    }
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);

    const hasil = rapikanHasil(await res.json());
    if (!hasil) throw new Error('Format jawaban layanan AI tidak sesuai kontrak');

    simpanCache(teks, hasil);
    return hasil;
  } catch (err) {
    const pesan = err.name === 'TimeoutError' ? `tidak menjawab dalam ${BATAS_TIMEOUT} ms` : err.message;
    console.warn('Layanan AI tidak tersedia:', pesan);
    return null;
  }
};

/**
 * Cek kesehatan layanan AI via endpoint /health (untuk halaman pemilik / debugging).
 * Mengembalikan objek { tersambung: boolean, pesan: string, detail?: object }.
 */
const cekStatusAI = async () => {
  const { url, apiKey } = konfigurasi();
  if (!url) return { tersambung: false, pesan: 'AI_SERVICE_URL belum diisi di .env backend' };
  if (!apiKey) return { tersambung: false, pesan: 'AI_SERVICE_KEY belum diisi di .env backend' };

  try {
    const res = await fetch(`${url}/health`, {
      headers: { 'X-API-Key': apiKey },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { tersambung: false, pesan: `Layanan AI membalas status ${res.status}` };
    const isi = await res.json().catch(() => ({}));
    return { tersambung: true, pesan: 'Layanan AI aktif', detail: isi };
  } catch (err) {
    return { tersambung: false, pesan: `Layanan AI tidak bisa dihubungi (${err.message})` };
  }
};

const BATAS_TIMEOUT_CHAT = Number(process.env.AI_CHAT_TIMEOUT_MS) || 30000;
const BATAS_TIMEOUT_PREDIKSI = Number(process.env.AI_PREDIKSI_TIMEOUT_MS) || 30000;
const BATAS_TIMEOUT_NOTIFIKASI = Number(process.env.AI_NOTIFIKASI_TIMEOUT_MS) || 8000;
const RISIKO_PREDIKSI_VALID = ['rendah', 'sedang', 'tinggi', 'data_kurang'];

/**
 * Prediksi risiko tidak memperpanjang sewa secara batch (maksimal 100 penghuni per permintaan).
 * Mengembalikan { hasil: [...], versi_model } atau null jika layanan AI tidak tersedia / gagal.
 */
const prediksiPerpanjangan = async (daftarPenghuni) => {
  if (!Array.isArray(daftarPenghuni) || daftarPenghuni.length === 0) return null;

  const { url, apiKey } = konfigurasi();
  if (!url) {
    console.warn('AI_SERVICE_URL belum diisi di .env, prediksi perpanjangan tidak dipanggil');
    return null;
  }
  if (!apiKey) {
    console.warn('AI_SERVICE_KEY belum diisi di .env, prediksi perpanjangan tidak dipanggil');
    return null;
  }

  try {
    const res = await fetch(`${url}/api/v1/prediksi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({ penghuni: daftarPenghuni }),
      signal: AbortSignal.timeout(BATAS_TIMEOUT_PREDIKSI),
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error('API key ditolak layanan AI (cek AI_SERVICE_KEY di kedua sisi)');
    }
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);

    const isi = await res.json();
    if (!isi || !Array.isArray(isi.hasil)) {
      throw new Error('Format jawaban prediksi layanan AI tidak sesuai kontrak');
    }

    const hasil = isi.hasil.map((item) => {
      const risikoMentah = String(item?.risiko || '').trim().toLowerCase();
      const risiko = RISIKO_PREDIKSI_VALID.includes(risikoMentah) ? risikoMentah : 'data_kurang';
      const skorAngka = item?.skor_risiko === null || item?.skor_risiko === undefined ? null : Number(item.skor_risiko);
      const skor_risiko = skorAngka !== null && Number.isFinite(skorAngka)
        ? Number(Math.min(Math.max(skorAngka, 0), 1).toFixed(4))
        : null;
      return {
        id: String(item?.id ?? ''),
        skor_risiko,
        risiko,
        perlu_ditinjau: item?.perlu_ditinjau === true,
        data_lengkap: item?.data_lengkap !== false && risiko !== 'data_kurang',
        faktor_risiko: Array.isArray(item?.faktor_risiko)
          ? item.faktor_risiko.map((f) => String(f).trim()).filter(Boolean).slice(0, 5)
          : [],
      };
    });

    return {
      hasil,
      versi_model: typeof isi.versi_model === 'string' && isi.versi_model.trim()
        ? isi.versi_model.trim()
        : 'prediksi-v2',
    };
  } catch (err) {
    const alasan = err.name === 'TimeoutError'
      ? `tidak menjawab dalam ${BATAS_TIMEOUT_PREDIKSI} ms`
      : err.message;
    console.warn('Layanan prediksi AI tidak tersedia:', alasan);
    return null;
  }
};

/**
 * Tanya chatbot RAG. riwayat: [{ peran: 'user'|'bot', pesan }] (pesan-pesan sebelumnya di sesi ini).
 * konteksDinamis (opsional): ringkasan data live non-PII dari PostgreSQL (mis. ketersediaan kamar kosong terkini).
 * Mengembalikan { jawaban, sumber, ditolak } atau null kalau layanan AI tidak bisa dipakai.
 */
const tanyaAsisten = async (pesan, riwayat = [], konteksDinamis = null) => {
  const { url, apiKey } = konfigurasi();
  if (!url || !apiKey) return null;

  try {
    const payload = { pesan, riwayat };
    if (typeof konteksDinamis === 'string' && konteksDinamis.trim()) {
      payload.konteks_dinamis = konteksDinamis.trim().slice(0, 1500);
    }
    const res = await fetch(`${url}/api/v1/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(BATAS_TIMEOUT_CHAT),
    });
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);
    const isi = await res.json();
    const jawaban = typeof isi?.jawaban === 'string' ? isi.jawaban.trim() : '';
    if (!jawaban) throw new Error('Jawaban chat kosong');
    return {
      jawaban: jawaban.slice(0, 4000),
      sumber: Array.isArray(isi.sumber) ? isi.sumber.map(String).slice(0, 5) : [],
      ditolak: isi.ditolak === true,
    };
  } catch (err) {
    const alasan = err.name === 'TimeoutError' ? `tidak menjawab dalam ${BATAS_TIMEOUT_CHAT} ms` : err.message;
    console.warn('Layanan chat AI tidak tersedia:', alasan);
    return null;
  }
};

/**
 * Kirim notifikasi proaktif ke Telegram & WhatsApp pemilik/penjaga melalui gateway AI Service.
 * Gagal jaringan / env belum diset selalu ditangani secara diam-diam (mengembalikan null, tidak pernah throw).
 */
const kirimNotifikasiKanal = async ({
  jenis = 'umum',
  target = 'pemilik',
  judul,
  pesan,
  tautanPath = null,
  kunciDedup = null,
  fotoUrl = null,
} = {}) => {
  const { url, apiKey } = konfigurasi();
  const judulBersih = typeof judul === 'string' ? judul.trim().slice(0, 200) : '';
  const pesanBersih = typeof pesan === 'string' ? pesan.trim().slice(0, 2500) : '';
  if (!url || !apiKey || !judulBersih || !pesanBersih) return null;

  try {
    const payload = {
      jenis,
      target,
      judul: judulBersih,
      pesan: pesanBersih,
    };
    if (typeof tautanPath === 'string' && tautanPath.trim()) {
      payload.tautan_path = tautanPath.trim().slice(0, 200);
    }
    if (typeof kunciDedup === 'string' && kunciDedup.trim()) {
      payload.kunci_dedup = kunciDedup.trim().slice(0, 120);
    }
    if (typeof fotoUrl === 'string' && /^https?:\/\//i.test(fotoUrl.trim())) {
      payload.foto_url = fotoUrl.trim().slice(0, 2000);
    }

    const res = await fetch(`${url}/api/v1/notifikasi/kirim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(BATAS_TIMEOUT_NOTIFIKASI),
    });
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);

    const isi = await res.json();
    return {
      ok: isi?.ok === true,
      terkirim_telegram: Number(isi?.terkirim_telegram || 0),
      terkirim_whatsapp: Number(isi?.terkirim_whatsapp || 0),
      duplikat: isi?.duplikat === true,
    };
  } catch (err) {
    const alasan = err.name === 'TimeoutError'
      ? `tidak menjawab dalam ${BATAS_TIMEOUT_NOTIFIKASI} ms`
      : err.message;
    console.warn('Gagal mengirim notifikasi kanal via layanan AI:', alasan);
    return null;
  }
};

module.exports = {
  prediksiLaporan,
  prediksiPerpanjangan,
  cekStatusAI,
  tanyaAsisten,
  kirimNotifikasiKanal,
  rapikanHasil,
  PRIORITAS_VALID,
  KATEGORI_SISTEM,
};

// Penghubung ke layanan AI klasifikasi laporan (FastAPI milik tim AI, berbasis Gemini).
//
// Kontrak:  POST {AI_SERVICE_URL}/predict/laporan   header X-API-Key
//           body { teks }  ->  { kategori, prioritas, confidence, versi_model, alasan? }
//           GET  {AI_SERVICE_URL}/health
// Nama lain yang juga diterima (sesuai spec lama): urgensi -> prioritas, skor -> confidence.
//
// .env backend:
//   AI_SERVICE_URL=http://localhost:8000
//   AI_SERVICE_KEY=<sama dengan di ai-service/.env>
//   AI_SERVICE_TIMEOUT_MS=10000   (opsional, Gemini kadang butuh > 5 detik)

const PRIORITAS_VALID = ['rendah', 'sedang', 'tinggi', 'darurat'];
const BATAS_TIMEOUT = Number(process.env.AI_SERVICE_TIMEOUT_MS) || 10000;

// Cache singkat: teks yang sama (pratinjau saat mengetik lalu disimpan) tidak memanggil Gemini dua kali
const CACHE_MAKS = 200;
const CACHE_UMUR_MS = 10 * 60 * 1000;
const cache = new Map(); // teks -> { hasil, waktu }

const kunciCache = (teks) => teks.trim().replace(/\s+/g, ' ').toLowerCase();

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

const simpanCache = (teks, hasil) => {
  if (cache.size >= CACHE_MAKS) cache.delete(cache.keys().next().value); // buang yang paling lama
  cache.set(kunciCache(teks), { hasil, waktu: Date.now() });
};

// Rapikan jawaban layanan AI supaya selalu cocok dengan kolom & CHECK di database
const rapikanHasil = (mentah) => {
  if (!mentah || typeof mentah !== 'object') return null;

  const kategori = String(mentah.kategori || '').trim().toLowerCase().slice(0, 50);
  const prioritas = String(mentah.prioritas || mentah.urgensi || '').trim().toLowerCase();
  if (!kategori || !PRIORITAS_VALID.includes(prioritas)) return null;

  let confidence = Number(mentah.confidence ?? mentah.skor);
  if (!Number.isFinite(confidence)) confidence = null;
  else if (confidence > 1 && confidence <= 100) confidence /= 100; // dikirim dalam persen
  if (confidence !== null) confidence = Math.min(Math.max(confidence, 0), 1);

  return {
    kategori,
    prioritas,
    confidence: confidence === null ? null : Number(confidence.toFixed(3)),
    versi_model: String(mentah.versi_model || 'ai-service').slice(0, 20),
    alasan: typeof mentah.alasan === 'string' ? mentah.alasan.slice(0, 500) : null,
  };
};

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
    const res = await fetch(`${url}/predict/laporan`, {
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

/** Cek kesehatan layanan AI (untuk halaman pemilik / debugging) */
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

module.exports = { prediksiLaporan, cekStatusAI, rapikanHasil, PRIORITAS_VALID };

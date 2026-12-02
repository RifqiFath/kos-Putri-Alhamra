// Memanggil layanan AI (FastAPI)
const prediksiLaporan = async (teks) => {
  const url = process.env.AI_SERVICE_URL;
  if (!url) return null;

  const apiKey = process.env.AI_SERVICE_KEY;
  if (!apiKey) {
    console.warn('AI_SERVICE_KEY belum diisi di .env, layanan AI tidak dipanggil');
    return null;
  }

  const base = url.replace(/\/$/, '');

  try {
    const res = await fetch(`${base}/api/v1/laporan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({ teks }),
      signal: AbortSignal.timeout(60000), // cold start bisa > 30 detik
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error('API key ditolak layanan AI (cek AI_SERVICE_KEY di kedua sisi)');
    }
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);

    const raw = await res.json();
    // Map response dari AI format ke format yang diharapkan Backend FS
    const hasil = {
      kategori: raw.kategori,
      prioritas: raw.urgensi, // AI: urgensi -> Backend: prioritas
      confidence: raw.keyakinan, // AI: keyakinan -> Backend: confidence
      versi_model: raw.versi_model,
    };

    if (!hasil.kategori || !hasil.prioritas) throw new Error('Format jawaban layanan AI tidak sesuai');
    return hasil;
  } catch (err) {
    console.warn('Layanan AI tidak tersedia:', err.message);
    return null;
  }
};

module.exports = { prediksiLaporan };

const tanyaAsisten = async (pesan, riwayat = []) => {
  const url = process.env.AI_SERVICE_URL;
  if (!url) return null;

  const apiKey = process.env.AI_SERVICE_KEY;
  if (!apiKey) return null;

  const base = url.replace(/\/$/, '');
  try {
    const res = await fetch(`${base}/api/v1/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({ pesan, riwayat }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('Layanan chat AI tidak tersedia:', err.message);
    return null;
  }
};

module.exports = { prediksiLaporan, tanyaAsisten };
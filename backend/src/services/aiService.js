// Memanggil layanan AI (FastAPI)
const prediksiLaporan = async (teks) => {
  const url = process.env.AI_SERVICE_URL;
  if (!url) return null;

  const apiKey = process.env.AI_SERVICE_KEY;
  if (!apiKey) {
    console.warn('AI_SERVICE_KEY belum diisi di .env, layanan AI tidak dipanggil');
    return null;
  }

  try {
    const res = await fetch(`${url}/predict/laporan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify({ teks }),
      signal: AbortSignal.timeout(5000), // maksimal 5 detik
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error('API key ditolak layanan AI (cek AI_SERVICE_KEY di kedua sisi)');
    }
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);

    const hasil = await res.json(); // { kategori, prioritas, confidence, versi_model }
    if (!hasil.kategori || !hasil.prioritas) throw new Error('Format jawaban layanan AI tidak sesuai');
    return hasil;
  } catch (err) {
    console.warn('Layanan AI tidak tersedia:', err.message);
    return null;
  }
};

module.exports = { prediksiLaporan };
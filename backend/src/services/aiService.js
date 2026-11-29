// Memanggil layanan AI (FastAPI). Kalau layanan mati atau lambat, kembalikan null
// supaya laporan tetap bisa dibuat.
const prediksiLaporan = async (teks) => {
  const url = process.env.AI_SERVICE_URL;
  if (!url) return null;

  try {
    const res = await fetch(`${url}/predict/laporan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teks }),
      signal: AbortSignal.timeout(5000), // maksimal 5 detik
    });
    if (!res.ok) throw new Error(`Layanan AI membalas status ${res.status}`);
    return await res.json(); // { kategori, prioritas, confidence, versi_model }
  } catch (err) {
    console.warn('Layanan AI tidak tersedia:', err.message);
    return null;
  }
};

module.exports = { prediksiLaporan };
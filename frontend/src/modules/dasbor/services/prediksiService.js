import api from '../../../shared/services/api';

/**
 * Mengambil hasil prediksi retensi penghuni (AI Churn Risk) dari Backend Express.
 * Timeout diperpanjang ke 35 detik untuk mengakomodasi panggilan batch ke layanan AI FastAPI.
 * @param {boolean} paksa - Jika true, melewati cache server 3 menit (?paksa=1).
 * @returns {Promise<Object>} Data status AI, versi model, ringkasan, dan daftar penghuni beserta skor risiko.
 */
export const ambilPrediksiRetensi = async (paksa = false) => {
  const endpoint = paksa ? '/prediksi/retensi?paksa=1' : '/prediksi/retensi';
  const res = await api.get(endpoint, { timeout: 35000 });
  return res.data;
};

/**
 * Meminta Backend Express mengirim ringkasan penghuni berisiko tinggi ke Telegram/WA pemilik via AI Gateway.
 * @returns {Promise<{terkirim_telegram: number, terkirim_whatsapp: number, duplikat: boolean, total_tinggi: number}>}
 */
export const kirimRingkasanRetensiKanal = async () => {
  const res = await api.post('/prediksi/kirim-ringkasan', {}, { timeout: 20000 });
  return res.data;
};

export default {
  ambilPrediksiRetensi,
  kirimRingkasanRetensiKanal,
};

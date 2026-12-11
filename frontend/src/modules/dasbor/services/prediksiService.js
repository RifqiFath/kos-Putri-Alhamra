import api from '../../../shared/services/api';

/**
 * Mengambil hasil prediksi retensi penghuni (AI Churn Risk) dari Backend Express.
 * Timeout diperpanjang ke 35 detik untuk mengakomodasi panggilan batch ke layanan AI FastAPI.
 * @returns {Promise<Object>} Data status AI, versi model, ringkasan, dan daftar penghuni beserta skor risiko.
 */
export const ambilPrediksiRetensi = async () => {
  const res = await api.get('/prediksi/retensi', { timeout: 35000 });
  return res.data;
};

export default {
  ambilPrediksiRetensi,
};

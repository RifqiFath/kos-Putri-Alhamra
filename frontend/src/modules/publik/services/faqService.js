import api from '../../../shared/services/api';

// Mengambil FAQ aktif dari database (tabel faq) lewat GET /faq.
// Mengembalikan array { id, tanya, jawab, kategori }.
export const ambilDaftarFaq = async () => {
  const hasil = await api.get('/faq');
  return (hasil.data || []).map((f) => ({
    id: f.faq_id,
    tanya: f.pertanyaan,
    jawab: f.jawaban,
    kategori: f.kategori,
  }));
};

export default { ambilDaftarFaq };

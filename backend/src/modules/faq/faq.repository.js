const pool = require('../../config/db');

// Mengambil FAQ yang aktif (is_active = true) dari tabel faq.
// Tidak menerima parameter. Mengembalikan array { faq_id, pertanyaan, jawaban, kategori } berurutan faq_id.
const ambilFaqAktif = async () => {
  const { rows } = await pool.query(
    `SELECT faq_id, pertanyaan, jawaban, kategori
       FROM faq
      WHERE is_active
      ORDER BY faq_id`,
  );
  return rows;
};

module.exports = { ambilFaqAktif };

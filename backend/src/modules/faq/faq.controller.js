const faqService = require('./faq.service');

// Handler endpoint GET / (publik) untuk memuat FAQ aktif landing page.
// Parameter: req (Express Request), res (Express Response). Mengembalikan respon JSON daftar FAQ.
const daftarFaq = async (req, res) => {
  try {
    const data = await faqService.ambilFaqAktif();
    res.set('Cache-Control', 'public, max-age=60'); // browser boleh menyimpan 1 menit
    return res.json({ sukses: true, pesan: 'Daftar FAQ berhasil dimuat', data });
  } catch (err) {
    console.error('Gagal memuat FAQ:', err.message); // detail hanya di log server
    return res.status(500).json({ sukses: false, pesan: 'FAQ tidak dapat dimuat' });
  }
};

module.exports = { daftarFaq };

const faqRepo = require('./faq.repository');

// Mengambil daftar FAQ aktif untuk landing page dari repository.
// Tidak menerima parameter. Mengembalikan array objek FAQ.
const ambilFaqAktif = async () => {
  return faqRepo.ambilFaqAktif();
};

module.exports = { ambilFaqAktif };

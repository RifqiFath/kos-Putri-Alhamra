const kamarRepo = require('./kamar.repository');

// Mengambil semua data kamar beserta informasi penghuni dan laporan aktif dari repository.
// Tidak menerima parameter. Mengembalikan array objek data kamar.
const ambilSemuaKamar = async () => {
  return kamarRepo.ambilDaftarKamar();
};

module.exports = { ambilSemuaKamar };

const chatService = require('./chat.service');

// Menangani error dari layer service dan mengirim respon JSON sesuai statusCode atau 500 jika tak terduga.
// Parameter: res (Express Response), err (Error). Mengembalikan respon HTTP JSON.
const tanganiGalat = (res, err) => {
  if (err.statusCode) {
    return res.status(err.statusCode).json({ sukses: false, pesan: err.message });
  }
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Handler endpoint POST / untuk mengirim pertanyaan ke asisten AI dan mengembalikan jawabannya.
// Parameter: req (Express Request), res (Express Response). Mengembalikan respon JSON berisi hasil jawaban AI.
const kirimPesan = async (req, res) => {
  try {
    const hasil = await chatService.prosesKirimPesan(
      req.body.pesan,
      req.body.session_id,
      req.headers.authorization
    );
    return res.json({ sukses: true, pesan: 'Jawaban berhasil dibuat', data: hasil });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

// Handler endpoint GET /:sessionId untuk mengambil riwayat percakapan berdasarkan ID sesi.
// Parameter: req (Express Request), res (Express Response). Mengembalikan respon JSON berisi daftar riwayat chat.
const riwayatSesi = async (req, res) => {
  try {
    const rows = await chatService.ambilRiwayat(req.params.sessionId);
    return res.json({ sukses: true, pesan: 'Riwayat chat berhasil dimuat', data: rows });
  } catch (err) {
    return tanganiGalat(res, err);
  }
};

module.exports = { kirimPesan, riwayatSesi };

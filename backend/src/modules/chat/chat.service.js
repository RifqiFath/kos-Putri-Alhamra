const jwt = require('jsonwebtoken');
const { tanyaAsisten } = require('../../services/aiService');
const chatRepo = require('./chat.repository');

const JUMLAH_KONTEKS = 10;
const JUMLAH_RIWAYAT = 50;

// Membuat objek Error dengan properti statusCode HTTP untuk dilempar ke controller.
// Parameter: status (number), pesan (string). Mengembalikan instance Error.
const buatGalat = (status, pesan) => {
  const err = new Error(pesan);
  err.statusCode = status;
  return err;
};

// Mengekstrak dan memverifikasi token JWT opsional dari header Authorization untuk mendapatkan akun_id aktif.
// Parameter: headerAuth (string|undefined). Mengembalikan akun_id aktif atau null jika tidak ada/tidak valid.
const akunDariToken = async (headerAuth) => {
  const header = headerAuth || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const { akun_id: akunId } = jwt.verify(header.slice(7), process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    return chatRepo.cariAkunAktif(akunId);
  } catch {
    return null;
  }
};

// Memproses pesan pengguna: mengambil konteks, menyimpan pesan user, meminta jawaban asisten AI, lalu menyimpan balasan bot.
// Parameter: pesanMentah (string), sessionId (string), headerAuth (string|undefined). Mengembalikan hasil jawaban AI.
const prosesKirimPesan = async (pesanMentah, sessionId, headerAuth) => {
  const pesan = pesanMentah.trim();
  const akunId = await akunDariToken(headerAuth);

  const sebelumnya = await chatRepo.ambilKonteksTerakhir(sessionId, JUMLAH_KONTEKS);
  await chatRepo.simpanPesan(sessionId, 'user', pesan, akunId);

  const hasil = await tanyaAsisten(
    pesan,
    sebelumnya.map((r) => ({ peran: r.sender, pesan: r.pesan }))
  );
  if (!hasil) {
    throw buatGalat(503, 'Asisten AI sedang tidak tersedia. Coba lagi sebentar lagi.');
  }

  await chatRepo.simpanPesan(sessionId, 'bot', hasil.jawaban, akunId);
  return hasil;
};

// Mengambil daftar riwayat pesan pada sesi chat tertentu sesuai batas maksimal riwayat.
// Parameter: sessionId (string). Mengembalikan array riwayat pesan.
const ambilRiwayat = async (sessionId) => {
  return chatRepo.ambilRiwayatSesi(sessionId, JUMLAH_RIWAYAT);
};

module.exports = {
  prosesKirimPesan,
  ambilRiwayat,
};

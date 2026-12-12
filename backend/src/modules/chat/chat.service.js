const jwt = require('jsonwebtoken');
const { tanyaAsisten } = require('../../services/aiService');
const { ambilRingkasanKamarTersedia } = require('../kamar/kamar.repository');
const chatRepo = require('./chat.repository');

const JUMLAH_KONTEKS = 10;
const JUMLAH_RIWAYAT = 50;
const POLA_TANYA_KAMAR_KOSONG = /\b(kosong|tersedia|sisa kamar|ketersediaan|ada kamar|kamar available|ready|penuh|slot kamar)\b/i;

// Format ringkasan non-PII ketersediaan kamar dari PostgreSQL menjadi teks ringkas untuk konteks_dinamis RAG.
const formatKonteksKamarTersedia = ({ total_kamar: totalKamar = 0, kamar_tersedia: daftar = [] } = {}) => {
  const total = Number(totalKamar) || 0;
  if (!Array.isArray(daftar) || daftar.length === 0) {
    return `Saat ini 0 dari ${total} kamar yang kosong (seluruh kamar terisi).`;
  }

  const rincian = daftar.map((k) => {
    const nomor = String(k.nomor_kamar || '-').trim();
    const tipeAsli = String(k.tipe || 'Standar').trim();
    const labelTipe = k.ac && !/ac/i.test(tipeAsli) ? `${tipeAsli} AC` : tipeAsli;
    const bagian = [`Tipe ${labelTipe}`];
    if (k.lantai !== null && k.lantai !== undefined && Number.isFinite(Number(k.lantai))) {
      bagian.push(`Lantai ${Number(k.lantai)}`);
    }
    const harga = Number(k.harga_bulanan);
    if (Number.isFinite(harga) && harga > 0) {
      bagian.push(`Rp${harga.toLocaleString('id-ID')}/bln`);
    }
    return `Kamar ${nomor} (${bagian.join(', ')})`;
  });

  const ringkasan = `Total kamar tersedia saat ini: ${daftar.length} dari ${total} kamar. Daftar kamar tersedia: ${rincian.join(', ')}.`;
  return ringkasan.slice(0, 1500);
};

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

  let konteksDinamis = null;
  if (POLA_TANYA_KAMAR_KOSONG.test(pesan)) {
    try {
      const ringkasanKamar = await ambilRingkasanKamarTersedia();
      konteksDinamis = formatKonteksKamarTersedia(ringkasanKamar);
    } catch (err) {
      console.warn('Gagal mengambil ringkasan kamar tersedia untuk konteks chat:', err.message);
    }
  }

  const hasil = await tanyaAsisten(
    pesan,
    sebelumnya.map((r) => ({ peran: r.sender, pesan: r.pesan })),
    konteksDinamis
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

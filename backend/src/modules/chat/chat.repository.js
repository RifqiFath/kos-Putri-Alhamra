const pool = require('../../config/db');

// Memeriksa apakah akun dengan akun_id tertentu ada dan berstatus aktif.
// Parameter: akunId (number/string). Mengembalikan akun_id atau null.
const cariAkunAktif = async (akunId) => {
  const { rows } = await pool.query(
    'SELECT akun_id FROM akun WHERE akun_id = $1 AND is_active',
    [akunId]
  );
  return rows[0]?.akun_id || null;
};

// Mengambil sejumlah pesan terakhir pada sesi chat tertentu secara kronologis untuk konteks AI.
// Parameter: sessionId (string), batas (number). Mengembalikan array objek { sender, pesan }.
const ambilKonteksTerakhir = async (sessionId, batas) => {
  const { rows } = await pool.query(
    `SELECT sender, pesan FROM (
       SELECT sender, pesan, created_at FROM riwayat_chat
        WHERE session_id = $1 ORDER BY created_at DESC LIMIT $2
     ) t ORDER BY created_at`,
    [sessionId, batas]
  );
  return rows;
};

// Menyimpan satu pesan (dari 'user' atau 'bot') ke tabel riwayat_chat.
// Parameter: sessionId (string), sender (string), pesan (string), akunId (number/string|null).
const simpanPesan = async (sessionId, sender, pesan, akunId) => {
  await pool.query(
    'INSERT INTO riwayat_chat (session_id, sender, pesan, akun_id) VALUES ($1, $2, $3, $4)',
    [sessionId, sender, pesan, akunId]
  );
};

// Mengambil riwayat percakapan pada suatu sesi chat secara kronologis hingga batas tertentu.
// Parameter: sessionId (string), batas (number). Mengembalikan array objek { sender, pesan, created_at }.
const ambilRiwayatSesi = async (sessionId, batas) => {
  const { rows } = await pool.query(
    `SELECT sender, pesan, created_at FROM (
       SELECT sender, pesan, created_at FROM riwayat_chat
        WHERE session_id = $1 ORDER BY created_at DESC LIMIT $2
     ) t ORDER BY created_at`,
    [sessionId, batas]
  );
  return rows;
};

module.exports = {
  cariAkunAktif,
  ambilKonteksTerakhir,
  simpanPesan,
  ambilRiwayatSesi,
};

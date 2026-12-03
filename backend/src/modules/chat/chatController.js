const jwt = require('jsonwebtoken');
const pool = require('../../config/db');
const { tanyaAsisten } = require('../../services/aiService');

// Chatbot landing page (publik). Riwayat disimpan di tabel riwayat_chat:
//   session_id  : id acak dari browser (satu jendela chat = satu sesi)
//   sender      : 'user' | 'bot'
//   pesan       : isi pesan
//   akun_id     : diisi kalau pengirim sedang login (boleh kosong)

const JUMLAH_KONTEKS = 10;  // pesan terakhir yang dikirim ke AI sebagai riwayat
const JUMLAH_RIWAYAT = 50;  // pesan yang dikembalikan ke browser saat jendela dibuka lagi

// Token login bersifat opsional: kalau valid, akun_id ikut dicatat; kalau tidak, chat tetap jalan.
const akunDariToken = async (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const { akun_id: akunId } = jwt.verify(header.slice(7), process.env.JWT_SECRET, { algorithms: ['HS256'] });
    const { rows } = await pool.query('SELECT akun_id FROM akun WHERE akun_id = $1 AND is_active', [akunId]);
    return rows[0]?.akun_id || null;
  } catch {
    return null;
  }
};

const simpanPesan = (sessionId, sender, pesan, akunId) => pool.query(
  'INSERT INTO riwayat_chat (session_id, sender, pesan, akun_id) VALUES ($1, $2, $3, $4)',
  [sessionId, sender, pesan, akunId]
);

// POST /api/v1/chat   body: { pesan, session_id }
const kirimPesan = async (req, res) => {
  const pesan = req.body.pesan.trim();
  const sessionId = req.body.session_id;

  try {
    const akunId = await akunDariToken(req);

    // Riwayat diambil dari database (bukan dari browser) supaya tidak bisa dipalsukan
    const { rows: sebelumnya } = await pool.query(
      `SELECT sender, pesan FROM (
         SELECT sender, pesan, created_at FROM riwayat_chat
          WHERE session_id = $1 ORDER BY created_at DESC LIMIT $2
       ) t ORDER BY created_at`,
      [sessionId, JUMLAH_KONTEKS]
    );

    // Pertanyaan disimpan dulu: kalau AI gagal, pertanyaannya tetap tercatat untuk evaluasi
    await simpanPesan(sessionId, 'user', pesan, akunId);

    const hasil = await tanyaAsisten(pesan, sebelumnya.map((r) => ({ peran: r.sender, pesan: r.pesan })));
    if (!hasil) {
      return res.status(503).json({
        sukses: false, pesan: 'Asisten AI sedang tidak tersedia. Coba lagi sebentar lagi.',
      });
    }

    await simpanPesan(sessionId, 'bot', hasil.jawaban, akunId);
    return res.json({ sukses: true, pesan: 'Jawaban berhasil dibuat', data: hasil });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// GET /api/v1/chat/:sessionId -> riwayat sesi (supaya chat tidak hilang setelah halaman dimuat ulang)
const riwayatSesi = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT sender, pesan, created_at FROM (
         SELECT sender, pesan, created_at FROM riwayat_chat
          WHERE session_id = $1 ORDER BY created_at DESC LIMIT $2
       ) t ORDER BY created_at`,
      [req.params.sessionId, JUMLAH_RIWAYAT]
    );
    return res.json({ sukses: true, pesan: 'Riwayat chat berhasil dimuat', data: rows });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { kirimPesan, riwayatSesi };

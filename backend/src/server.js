require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');

const { prediksiLaporan, tanyaAsisten } = require('./services/aiService');

const app = express();
app.use(cors());
app.use(express.json());

// Route utama: supaya localhost:3000 tidak "Cannot GET /"
app.get('/', (req, res) => {
  res.json({ sukses: true, pesan: 'API Kos Putri Alhamra berjalan' });
});

// Route publik: Asisten AI untuk landing page & chatbot
app.post('/api/v1/chat', async (req, res) => {
  const { pesan, riwayat = [] } = req.body;
  if (!pesan || pesan.trim().length < 1) {
    return res.status(400).json({ jawaban: 'Pertanyaan tidak boleh kosong', sumber: [], ditolak: true });
  }
  const hasil = await tanyaAsisten(pesan, riwayat);
  if (!hasil) {
    return res.status(503).json({ jawaban: 'Layanan AI sedang tidak tersedia', sumber: [], ditolak: true });
  }
  return res.json({
    jawaban: hasil.jawaban || 'Maaf, aku tidak mengerti pertanyaanmu.',
    sumber: hasil.sumber || [],
    ditolak: hasil.ditolak || false,
  });
});

// Cek koneksi ke Supabase
app.get('/api/v1/health', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS jumlah FROM kamar');
    res.json({ sukses: true, pesan: 'Terhubung ke Supabase', data: rows[0] });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

// Route auth
app.use('/api/v1/auth', require('./modules/auth/authRoutes'));
app.use('/api/v1/laporan', require('./modules/laporan/laporanRoutes'));
app.use('/api/v1/kamar', require('./modules/kamar/kamarRoutes'));
app.use('/api/v1/penghuni', require('./modules/penghuni/penghuniRoutes'));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend jalan di http://localhost:${PORT}`));
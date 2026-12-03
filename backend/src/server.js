require("dotenv").config();
const express = require("express");
const cors = require("cors");
const pool = require("./config/db");

// Tanpa JWT_SECRET semua token bisa dipalsukan -> jangan jalan sama sekali
if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET belum diisi di file .env");
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
  console.warn(
    "PERINGATAN: JWT_SECRET terlalu pendek (minimal 32 karakter acak). Buat dengan:",
  );
  console.warn(
    "  node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\"",
  );
}

// CORS: hanya alamat frontend yang boleh memanggil API dari browser.
// Isi CORS_ORIGIN di .env, pisahkan dengan koma kalau lebih dari satu.
// Postman / curl tidak mengirim Origin, jadi tetap bisa dipakai untuk uji.
const ORIGIN_DIIZINKAN = (
  process.env.CORS_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const app = express();
app.set("trust proxy", 1); // supaya batas percobaan (login, chat) membaca IP asli saat di-deploy
app.use(
  cors({
    origin: (origin, cb) =>
      cb(null, !origin || ORIGIN_DIIZINKAN.includes(origin)),
  }),
);
app.use(express.json({ limit: "8mb" })); // bukti transfer dikirim sebagai base64 (maks 5 MB gambar)

// Route utama: supaya localhost:3000 tidak "Cannot GET /"
app.get("/", (req, res) => {
  res.json({ sukses: true, pesan: "API Kos Putri Alhamra berjalan" });
});

// Cek koneksi ke Supabase
app.get("/api/v1/health", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT COUNT(*)::int AS jumlah FROM kamar",
    );
    res.json({ sukses: true, pesan: "Terhubung ke Supabase", data: rows[0] });
  } catch (err) {
    console.error("Health check gagal:", err.message); // detail hanya di log server
    res
      .status(500)
      .json({ sukses: false, pesan: "Database tidak dapat dihubungi" });
  }
});

// Pelaporan: Laporan kerusakan, kebersihan, dll. (pemilik, penjaga, penghuni)
app.use("/api/v1/auth", require("./modules/auth/authRoutes"));
app.use("/api/v1/laporan", require("./modules/laporan/laporanRoutes"));
app.use("/api/v1/notifikasi", require("./modules/notifikasi/notifikasiRoutes"));
app.use("/api/v1/kamar", require("./modules/kamar/kamarRoutes"));
app.use("/api/v1/penghuni", require("./modules/penghuni/penghuniRoutes"));
app.use("/api/v1/kebersihan", require("./modules/kebersihan/kebersihanRoutes"));
app.use("/api/v1/chat", require("./modules/chat/chatRoutes")); // publik: chatbot landing page
// Keuangan: tagihan, pembayaran, pengeluaran, pengingat, tarif
app.use("/api/v1/tagihan", require("./modules/tagihan/tagihanRoutes"));
app.use("/api/v1/pembayaran", require("./modules/pembayaran/pembayaranRoutes"));
app.use(
  "/api/v1/keuangan/pengeluaran",
  require("./modules/pengeluaran/pengeluaranRoutes"),
); // harus sebelum /keuangan
app.use("/api/v1/keuangan", require("./modules/keuangan/keuanganRoutes"));
app.use("/api/v1/pengingat", require("./modules/pengingat/pengingatRoutes"));
app.use("/api/v1/tarif", require("./modules/tarif/tarifRoutes"));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`Backend jalan di http://localhost:${PORT}`),
);

// Penjadwal: terbitkan tagihan, tandai terlambat, kirim pengingat. Isi JALANKAN_JOB=false di .env laptop.
require("./jobs/pengingatJob").mulai();

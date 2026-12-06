const pool = require('../../config/db');
const { ambilTagihan } = require('../../services/tagihanService');
const { kirimNotifikasi, akunPemilik, akunPenghuniKamar } = require('../../services/notifikasiService');
const { hariIniWIB, labelPeriode } = require('../../utils/tanggal');
const { supabase, BUCKET_BUKTI } = require('../../config/supabase');
const { AWALAN_BUKTI } = require('../../services/tagihanService');

const MAKS_BYTE_BUKTI = 5 * 1024 * 1024; // sama dengan batas di frontend (5 MB)

// Galat yang sudah diketahui penyebabnya; dibalas ke pengguna apa adanya
class GalatBisnis extends Error {
  constructor(status, pesan) { super(pesan); this.status = status; }
}

const idValid = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

// Bukti harus data URL gambar JPG/PNG/WEBP, ukuran <= 5 MB, dan isinya benar-benar gambar
const periksaBukti = (url) => {
  if (typeof url !== 'string' || url === '') throw new GalatBisnis(400, 'Foto bukti transfer wajib diunggah');
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
  if (!m) throw new GalatBisnis(400, 'Format bukti tidak valid. Gunakan gambar JPG, PNG, atau WEBP.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAKS_BYTE_BUKTI) throw new GalatBisnis(400, 'Ukuran gambar melebihi batas 5 MB.');
  const jpeg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf.length > 4 && buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const webp = buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  const cocok = { jpeg, png, webp }[m[1]];
  if (!cocok) throw new GalatBisnis(400, 'Isi berkas tidak sesuai dengan format gambar.');
  return { buf, tipe: `image/${m[1]}`, ekstensi: m[1] === 'jpeg' ? 'jpg' : m[1] };
};

// Jalankan fungsi di dalam satu transaksi; kalau ada yang gagal semuanya dibatalkan
const dalamTransaksi = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const hasil = await fn(client);
    await client.query('COMMIT');
    return hasil;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

const balasGalat = (res, err) => {
  if (err instanceof GalatBisnis) return res.status(err.status).json({ sukses: false, pesan: err.message });
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Kunci baris tagihan supaya dua permintaan bersamaan tidak saling menimpa
const kunciTagihan = async (client, id) => {
  const { rows } = await client.query(
    `SELECT t.tagihan_id, t.periode, t.jumlah_bulan, t.jumlah, t.status, h.kamar_id, k.nomor_kamar
       FROM tagihan t JOIN hunian h ON h.hunian_id = t.hunian_id JOIN kamar k ON k.kamar_id = h.kamar_id
      WHERE t.tagihan_id = $1 FOR UPDATE OF t`,
    [id]
  );
  if (!rows[0]) throw new GalatBisnis(404, 'Tagihan tidak ditemukan');
  return rows[0];
};

// POST /pembayaran/:tagihanId/bukti  (penghuni)
// body: { bukti_transfer_url: "data:image/...;base64,...", catatan_penghuni }
const unggahBukti = async (req, res) => {
  let pathBukti = null; // berkas yang sudah naik ke bucket; dihapus lagi kalau penyimpanan data gagal
  try {
    const id = Number(req.params.tagihanId);
    if (!idValid(id)) throw new GalatBisnis(400, 'ID tagihan tidak valid');
    const { bukti_transfer_url: bukti } = req.body || {};
    const catatan = String((req.body || {}).catatan_penghuni || '').trim();
    if (catatan.length > 500) throw new GalatBisnis(400, 'Catatan maksimal 500 karakter');
    const berkas = periksaBukti(bukti);

    await dalamTransaksi(async (client) => {
      const t = await kunciTagihan(client, id);

      const milik = await client.query(
        `SELECT 1 FROM hunian hp JOIN penghuni pp ON pp.penghuni_id = hp.penghuni_id
          WHERE pp.akun_id = $1 AND hp.kamar_id = $2 AND hp.status = 'aktif'`,
        [req.user.akun_id, t.kamar_id]
      );
      if (!milik.rows[0]) throw new GalatBisnis(403, 'Tagihan ini bukan milik kamar kamu');
      if (t.status === 'lunas') throw new GalatBisnis(409, 'Tagihan ini sudah lunas');

      const menunggu = await client.query(
        "SELECT 1 FROM pembayaran WHERE tagihan_id = $1 AND status = 'menunggu_verifikasi'", [id]
      );
      if (menunggu.rows[0]) throw new GalatBisnis(409, 'Bukti sebelumnya masih menunggu verifikasi pemilik');

      // Berkas gambar disimpan di bucket; database hanya menyimpan lokasinya (bukan base64 sebesar beberapa MB)
      pathBukti = `tagihan-${id}/${Date.now()}.${berkas.ekstensi}`;
      const { error: galatUpload } = await supabase.storage
        .from(BUCKET_BUKTI)
        .upload(pathBukti, berkas.buf, { contentType: berkas.tipe, upsert: false });
      if (galatUpload) {
        console.error('Upload bukti bayar gagal:', galatUpload.message);
        pathBukti = null;
        throw new GalatBisnis(502, 'Gagal mengunggah bukti ke penyimpanan. Coba lagi sebentar lagi.');
      }
      await client.query(
        `INSERT INTO pembayaran (tagihan_id, jumlah, tanggal_bayar, metode, bukti_bayar, catatan)
         VALUES ($1, $2, $3, 'qris', $4, $5)`,
        [id, t.jumlah, hariIniWIB(), AWALAN_BUKTI + pathBukti, catatan || null]
      );
      await kirimNotifikasi(client, await akunPemilik(client), {
        judul: 'Pembayaran baru menunggu verifikasi',
        pesan: `Kamar ${t.nomor_kamar} mengunggah bukti transfer sewa ${labelPeriode(t.periode, t.jumlah_bulan)}.`,
        tipe: 'tagihan',
        tautan: { pemilik: '/pemilik/verifikasi' },
      });
    });

    const [data] = await ambilTagihan(pool, { akunId: req.user.akun_id, role: req.user.role, id, sertakanBukti: true });
    return res.status(201).json({ sukses: true, pesan: 'Bukti transfer terkirim, menunggu verifikasi pemilik', data });
  } catch (err) {
    if (pathBukti) supabase.storage.from(BUCKET_BUKTI).remove([pathBukti]).catch(() => {}); // jangan tinggalkan berkas yatim
    if (err && err.code === '23505') { // indeks unik "satu pembayaran menunggu per tagihan"
      return res.status(409).json({ sukses: false, pesan: 'Bukti sebelumnya masih menunggu verifikasi pemilik' });
    }
    return balasGalat(res, err);
  }
};

// PATCH /pembayaran/:tagihanId/verifikasi  (pemilik)
// body: { aksi: "SETUJUI" | "TOLAK", alasan_penolakan }
const verifikasi = async (req, res) => {
  try {
    const id = Number(req.params.tagihanId);
    if (!idValid(id)) throw new GalatBisnis(400, 'ID tagihan tidak valid');
    const aksi = String((req.body || {}).aksi || '').toUpperCase();
    const alasan = String((req.body || {}).alasan_penolakan || '').trim();
    if (aksi !== 'SETUJUI' && aksi !== 'TOLAK') throw new GalatBisnis(400, 'Aksi harus SETUJUI atau TOLAK');
    if (aksi === 'TOLAK' && !alasan) throw new GalatBisnis(400, 'Alasan penolakan wajib diisi');
    if (alasan.length > 500) throw new GalatBisnis(400, 'Alasan penolakan maksimal 500 karakter');

    const pembayaran = await dalamTransaksi(async (client) => {
      const t = await kunciTagihan(client, id);
      if (t.status === 'lunas') throw new GalatBisnis(409, 'Tagihan ini sudah lunas');

      const { rows } = await client.query(
        `SELECT pembayaran_id, jumlah FROM pembayaran
          WHERE tagihan_id = $1 AND status = 'menunggu_verifikasi'
          ORDER BY pembayaran_id DESC LIMIT 1 FOR UPDATE`,
        [id]
      );
      const p = rows[0];
      if (!p) throw new GalatBisnis(409, 'Tidak ada pembayaran yang menunggu verifikasi');

      const penerima = await akunPenghuniKamar(client, t.kamar_id);
      if (aksi === 'SETUJUI') {
        await client.query(
          `UPDATE pembayaran SET status = 'diterima', diverifikasi_oleh = $2, diverifikasi_pada = now(),
                  alasan_penolakan = NULL WHERE pembayaran_id = $1`,
          [p.pembayaran_id, req.user.akun_id]
        );
        await client.query("UPDATE tagihan SET status = 'lunas', updated_at = now() WHERE tagihan_id = $1", [id]);
        await kirimNotifikasi(client, penerima, {
          judul: `Pembayaran sewa ${labelPeriode(t.periode, t.jumlah_bulan)} diterima`,
          pesan: `Pembayaran sewa kamar ${t.nomor_kamar} sudah diverifikasi. Tagihan lunas, terima kasih.`,
          tipe: 'tagihan',
          tautan: { penghuni: '/penghuni/tagihan' },
        });
      } else {
        await client.query(
          `UPDATE pembayaran SET status = 'ditolak', diverifikasi_oleh = $2, diverifikasi_pada = now(),
                  alasan_penolakan = $3 WHERE pembayaran_id = $1`,
          [p.pembayaran_id, req.user.akun_id, alasan]
        );
        await kirimNotifikasi(client, penerima, {
          judul: `Bukti transfer ${labelPeriode(t.periode, t.jumlah_bulan)} ditolak`,
          pesan: `Alasan: ${alasan}. Silakan unggah bukti transfer yang benar.`,
          tipe: 'tagihan',
          tautan: { penghuni: '/penghuni/tagihan' },
        });
      }
      return { ...p, kamar: t.nomor_kamar, periode: t.periode, jumlah_bulan: t.jumlah_bulan };
    });

    const [data] = await ambilTagihan(pool, { akunId: req.user.akun_id, role: req.user.role, id, sertakanBukti: true });
    const setuju = aksi === 'SETUJUI';
    return res.json({
      sukses: true,
      pesan: setuju
        ? 'Pembayaran sewa berhasil diverifikasi dan tercatat ke kas masuk.'
        : 'Pembayaran sewa telah ditolak dengan catatan alasan.',
      data: {
        tagihan: data,
        transaksi: setuju ? {
          id: `PAY-${pembayaran.pembayaran_id}`, payment_id: id, kategori: 'sewa_kamar', jenis_kas: 'pemasukan',
          nominal: Number(pembayaran.jumlah),
          keterangan: `Pelunasan sewa kamar ${pembayaran.kamar} (${data.nama_penghuni}) - ${labelPeriode(pembayaran.periode, pembayaran.jumlah_bulan)}`,
          tanggal_transaksi: hariIniWIB(),
        } : null,
      },
    });
  } catch (err) {
    return balasGalat(res, err);
  }
};

module.exports = { unggahBukti, verifikasi };

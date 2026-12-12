const { ambilTagihan, AWALAN_BUKTI } = require('../../services/tagihanService');
const { kirimNotifikasi, akunPemilik, akunPenghuniKamar } = require('../../services/notifikasiService');
const { kirimNotifikasiKanal } = require('../../services/aiService');
const { hariIniWIB, labelPeriode } = require('../../utils/tanggal');
const repo = require('./pembayaran.repository');

const MAKS_BYTE_BUKTI = 5 * 1024 * 1024; // sama dengan batas di frontend (5 MB)

// Galat yang sudah diketahui penyebabnya; dibalas ke pengguna apa adanya dengan status HTTP tertentu
class GalatBisnis extends Error {
  // Inisialisasi objek error dengan kode status HTTP dan pesan kesalahan
  constructor(status, pesan) {
    super(pesan);
    this.status = status;
  }
}

// Periksa apakah nilai merupakan bilangan bulat positif yang valid untuk ID
const idValid = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

// Validasi data URL bukti transfer (format JPG/PNG/WEBP, ukuran <= 5 MB, dan magic bytes cocok); kembalikan buffer, tipe MIME, dan ekstensi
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

// Proses unggah bukti transfer oleh penghuni: validasi input & file, simpan ke storage dan database dalam transaksi, lalu kirim notifikasi ke pemilik
const unggahBukti = async ({ tagihanId, body, user }) => {
  let pathBukti = null; // berkas yang sudah naik ke bucket; dihapus lagi kalau penyimpanan data gagal
  try {
    const id = Number(tagihanId);
    if (!idValid(id)) throw new GalatBisnis(400, 'ID tagihan tidak valid');
    const { bukti_transfer_url: bukti } = body || {};
    const catatan = String((body || {}).catatan_penghuni || '').trim();
    if (catatan.length > 500) throw new GalatBisnis(400, 'Catatan maksimal 500 karakter');
    const berkas = periksaBukti(bukti);

    let infoTagihan = null;
    await repo.dalamTransaksi(async (client) => {
      const t = await repo.kunciTagihan(client, id);
      if (!t) throw new GalatBisnis(404, 'Tagihan tidak ditemukan');
      infoTagihan = {
        nomor_kamar: t.nomor_kamar,
        periode: t.periode,
        jumlah_bulan: t.jumlah_bulan,
        jumlah: t.jumlah,
      };

      const milik = await repo.cekMilikKamar(client, user.akun_id, t.kamar_id);
      if (!milik) throw new GalatBisnis(403, 'Tagihan ini bukan milik kamar kamu');
      if (t.status === 'lunas') throw new GalatBisnis(409, 'Tagihan ini sudah lunas');

      const menunggu = await repo.cekPembayaranMenunggu(client, id);
      if (menunggu) throw new GalatBisnis(409, 'Bukti sebelumnya masih menunggu verifikasi pemilik');

      // Berkas gambar disimpan di bucket; database hanya menyimpan lokasinya (bukan base64 sebesar beberapa MB)
      pathBukti = `tagihan-${id}/${Date.now()}.${berkas.ekstensi}`;
      const galatUpload = await repo.unggahFileBukti(pathBukti, berkas.buf, berkas.tipe);
      if (galatUpload) {
        console.error('Upload bukti bayar gagal:', galatUpload.message);
        pathBukti = null;
        throw new GalatBisnis(502, 'Gagal mengunggah bukti ke penyimpanan. Coba lagi sebentar lagi.');
      }

      await repo.simpanPembayaran(client, {
        tagihanId: id,
        jumlah: t.jumlah,
        tanggalBayar: hariIniWIB(),
        buktiBayar: AWALAN_BUKTI + pathBukti,
        catatan: catatan || null,
      });

      await kirimNotifikasi(client, await akunPemilik(client), {
        judul: 'Pembayaran baru menunggu verifikasi',
        pesan: `Kamar ${t.nomor_kamar} mengunggah bukti transfer sewa ${labelPeriode(t.periode, t.jumlah_bulan)}.`,
        tipe: 'tagihan',
        tautan: { pemilik: '/pemilik/verifikasi' },
      });
    });

    const [data] = await ambilTagihan(repo.pool, { akunId: user.akun_id, role: user.role, id, sertakanBukti: true });

    // Pemicu #3: Bukti pembayaran baru masuk diteruskan ke Telegram/WA pemilik (fire-and-forget)
    const nomorKamar = data?.nomor_kamar || infoTagihan?.nomor_kamar;
    const periodeTeks = labelPeriode(
      data?.periode || infoTagihan?.periode,
      data?.jumlah_bulan || infoTagihan?.jumlah_bulan
    );
    const nominalAngka = Number(data?.jumlah ?? infoTagihan?.jumlah ?? 0);
    const nominalTeks = Number.isFinite(nominalAngka) && nominalAngka > 0
      ? `Rp${nominalAngka.toLocaleString('id-ID')}`
      : '-';
    void kirimNotifikasiKanal({
      jenis: 'pembayaran_baru',
      target: 'pemilik',
      judul: '💸 PEMBAYARAN BARU — Kos Putri Alhamra',
      pesan: [
        `• Kamar: ${nomorKamar ? `Kamar ${nomorKamar}` : '-'}`,
        `• Periode: ${periodeTeks}`,
        `• Nominal: ${nominalTeks}`,
        '• Status: Menunggu verifikasi pemilik',
        '',
        'Silakan periksa bukti transfer dan lakukan verifikasi di website.',
      ].join('\n'),
      tautanPath: '/pemilik/verifikasi',
      kunciDedup: `bayar-baru-${id}-${hariIniWIB()}`,
    });

    return data;
  } catch (err) {
    if (pathBukti) await repo.hapusFileBukti(pathBukti); // jangan tinggalkan berkas yatim
    if (err && err.code === '23505') { // indeks unik "satu pembayaran menunggu per tagihan"
      throw new GalatBisnis(409, 'Bukti sebelumnya masih menunggu verifikasi pemilik');
    }
    throw err;
  }
};

// Proses verifikasi pembayaran oleh pemilik (SETUJUI atau TOLAK): perbarui status pembayaran & tagihan, kirim notifikasi ke penghuni, dan kembalikan detail transaksi
const verifikasi = async ({ tagihanId, body, user }) => {
  const id = Number(tagihanId);
  if (!idValid(id)) throw new GalatBisnis(400, 'ID tagihan tidak valid');
  const aksi = String((body || {}).aksi || '').toUpperCase();
  const alasan = String((body || {}).alasan_penolakan || '').trim();
  if (aksi !== 'SETUJUI' && aksi !== 'TOLAK') throw new GalatBisnis(400, 'Aksi harus SETUJUI atau TOLAK');
  if (aksi === 'TOLAK' && !alasan) throw new GalatBisnis(400, 'Alasan penolakan wajib diisi');
  if (alasan.length > 500) throw new GalatBisnis(400, 'Alasan penolakan maksimal 500 karakter');

  const pembayaran = await repo.dalamTransaksi(async (client) => {
    const t = await repo.kunciTagihan(client, id);
    if (!t) throw new GalatBisnis(404, 'Tagihan tidak ditemukan');
    if (t.status === 'lunas') throw new GalatBisnis(409, 'Tagihan ini sudah lunas');

    const p = await repo.ambilPembayaranMenunggu(client, id);
    if (!p) throw new GalatBisnis(409, 'Tidak ada pembayaran yang menunggu verifikasi');

    const penerima = await akunPenghuniKamar(client, t.kamar_id);
    if (aksi === 'SETUJUI') {
      await repo.setujuiPembayaran(client, p.pembayaran_id, user.akun_id);
      await repo.tandaiTagihanLunas(client, id);
      await kirimNotifikasi(client, penerima, {
        judul: `Pembayaran sewa ${labelPeriode(t.periode, t.jumlah_bulan)} diterima`,
        pesan: `Pembayaran sewa kamar ${t.nomor_kamar} sudah diverifikasi. Tagihan lunas, terima kasih.`,
        tipe: 'tagihan',
        tautan: { penghuni: '/penghuni/tagihan' },
      });
    } else {
      await repo.tolakPembayaran(client, p.pembayaran_id, user.akun_id, alasan);
      await kirimNotifikasi(client, penerima, {
        judul: `Bukti transfer ${labelPeriode(t.periode, t.jumlah_bulan)} ditolak`,
        pesan: `Alasan: ${alasan}. Silakan unggah bukti transfer yang benar.`,
        tipe: 'tagihan',
        tautan: { penghuni: '/penghuni/tagihan' },
      });
    }
    return { ...p, kamar: t.nomor_kamar, periode: t.periode, jumlah_bulan: t.jumlah_bulan };
  });

  const [data] = await ambilTagihan(repo.pool, { akunId: user.akun_id, role: user.role, id, sertakanBukti: true });
  const setuju = aksi === 'SETUJUI';
  return {
    setuju,
    data: {
      tagihan: data,
      transaksi: setuju ? {
        id: `PAY-${pembayaran.pembayaran_id}`,
        payment_id: id,
        kategori: 'sewa_kamar',
        jenis_kas: 'pemasukan',
        nominal: Number(pembayaran.jumlah),
        keterangan: `Pelunasan sewa kamar ${pembayaran.kamar} (${data.nama_penghuni}) - ${labelPeriode(pembayaran.periode, pembayaran.jumlah_bulan)}`,
        tanggal_transaksi: hariIniWIB(),
      } : null,
    },
  };
};

module.exports = { GalatBisnis, unggahBukti, verifikasi };

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const penghuniRepo = require('./penghuni.repository');
const { cariTarif, DURASI_BAWAAN } = require('../../services/tagihanService');

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Membuat objek Error dengan properti statusCode HTTP untuk ditangani oleh controller.
 * @param {number} status - Kode status HTTP.
 * @param {string} pesan - Pesan galat yang akan dikirim ke klien.
 * @returns {Error} Instance Error yang dilengkapi statusCode.
 */
const buatGalat = (status, pesan) => {
  const err = new Error(pesan);
  err.statusCode = status;
  return err;
};

/**
 * Menghasilkan password acak sementara sepanjang 10 karakter alfanumerik yang mudah dibaca.
 * @returns {string} Password sementara dalam bentuk plain text.
 */
const buatPasswordSementara = () => {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(10), (b) => huruf[b % huruf.length]).join('');
};

/**
 * Menentukan kapasitas maksimal penghuni berdasarkan tipe kamar (2 untuk tipe berdua, 1 untuk lainnya).
 * @param {string} tipe - Tipe kamar.
 * @returns {number} Kapasitas maksimal kamar.
 */
const kapasitasKamar = (tipe) => (String(tipe || '').toLowerCase().includes('berdua') ? 2 : 1);

/**
 * Mengambil daftar penghuni berdasarkan filter status ('aktif' atau 'keluar').
 * @param {string} statusQuery - Nilai query status dari permintaan.
 * @returns {Promise<Array<Object>>} Daftar data penghuni.
 */
const ambilDaftar = async (statusQuery) => {
  const status = statusQuery === 'keluar' ? 'keluar' : 'aktif';
  return penghuniRepo.ambilDaftarPenghuni(status);
};

/**
 * Memvalidasi input, membuat akun, profil penghuni, serta hunian baru dalam satu transaksi database.
 * @param {Object} body - Data penghuni baru dari request body.
 * @returns {Promise<{pesan: string, data: Object}>} Pesan sukses dan kredensial sementara penghuni.
 */
const tambahPenghuni = async (body) => {
  const b = body || {};
  const nama = typeof b.nama === 'string' ? b.nama.trim() : '';
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const kamarId = Number(b.kamar_id);
  const tanggalMasuk = b.tanggal_masuk;
  // Paket bayar di muka (1/2/3/6 bulan). Tidak dikirim = 1 bulan (perilaku lama).
  const durasiBayar = b.durasi_bayar_bulan === undefined || b.durasi_bayar_bulan === null || b.durasi_bayar_bulan === ''
    ? 1
    : Number(b.durasi_bayar_bulan);

  if (!nama || nama.length > 100) {
    throw buatGalat(400, 'Nama wajib diisi (maksimal 100 karakter)');
  }
  if (!POLA_EMAIL.test(email) || email.length > 50) {
    throw buatGalat(400, 'Email tidak valid (maksimal 50 karakter)');
  }
  if (!kamarId) {
    throw buatGalat(400, 'Pilih kamar untuk penghuni');
  }
  if (!POLA_TANGGAL.test(tanggalMasuk || '')) {
    throw buatGalat(400, 'Tanggal masuk wajib diisi (format YYYY-MM-DD)');
  }
  if (!Number.isInteger(durasiBayar) || !DURASI_BAWAAN.includes(durasiBayar)) {
    throw buatGalat(400, `Paket bayar harus salah satu dari ${DURASI_BAWAAN.join(', ')} bulan`);
  }

  const client = await penghuniRepo.buatKoneksiTransaksi();
  try {
    await client.query('BEGIN');

    if (await penghuniRepo.cekEmailTerdaftar(client, email)) {
      await client.query('ROLLBACK');
      throw buatGalat(409, 'Email sudah dipakai akun lain');
    }

    const kamar = await penghuniRepo.kunciKamar(client, kamarId);
    if (!kamar) {
      await client.query('ROLLBACK');
      throw buatGalat(404, 'Kamar tidak ditemukan');
    }
    if (kamar.status === 'perbaikan') {
      await client.query('ROLLBACK');
      throw buatGalat(400, 'Kamar sedang dalam perbaikan');
    }
    const terisi = await penghuniRepo.hitungPenghuniAktifKamar(client, kamarId);
    if (terisi >= kapasitasKamar(kamar.tipe)) {
      await client.query('ROLLBACK');
      throw buatGalat(400, `Kamar ${kamar.nomor_kamar} sudah penuh`);
    }

    // Paket harus diizinkan oleh tarif kamar ini (tarif mengikuti tanggal masuk)
    const tarif = await cariTarif(client, { ac: kamar.ac, tipe: kamar.tipe, tanggalMasuk });
    const diizinkan = tarif ? tarif.durasi_diizinkan : DURASI_BAWAAN;
    if (!diizinkan.includes(durasiBayar)) {
      await client.query('ROLLBACK');
      throw buatGalat(400, `Paket ${durasiBayar} bulan tidak tersedia untuk kamar ${kamar.nomor_kamar}. Pilihan: ${diizinkan.join(', ')} bulan`);
    }

    const passwordSementara = buatPasswordSementara();
    const hash = await bcrypt.hash(passwordSementara, 10);

    const akunId = await penghuniRepo.buatAkunPenghuni(client, {
      email,
      hash,
      nama,
      no_hp: b.no_hp,
    });
    const penghuniId = await penghuniRepo.buatProfilPenghuni(client, {
      akunId,
      asal_instansi: b.asal_instansi,
      alamat_asal: b.alamat_asal,
      kontak_darurat_nama: b.kontak_darurat_nama,
      kontak_darurat_hp: b.kontak_darurat_hp,
    });
    await penghuniRepo.buatHunian(client, { penghuniId, kamarId, tanggalMasuk, durasiBayar });
    await penghuniRepo.tandaiKamarTerisi(client, kamarId);

    await client.query('COMMIT');
    return {
      pesan: `Penghuni ${nama} berhasil ditambahkan ke Kamar ${kamar.nomor_kamar}`,
      data: {
        penghuni_id: penghuniId,
        akun_id: akunId,
        email,
        password_sementara: passwordSementara,
        durasi_bayar_bulan: durasiBayar,
      },
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

/**
 * Mengakhiri masa hunian aktif penghuni, menonaktifkan akun, mengosongkan kamar jika kosong,
 * serta mengembalikan jumlah tagihan yang belum lunas.
 * @param {number|string} penghuniId - ID penghuni yang akan keluar.
 * @param {string} tanggalKeluar - Tanggal keluar berformat YYYY-MM-DD.
 * @returns {Promise<{pesan: string, data: {tagihan_belum_lunas: number}}>} Pesan konfirmasi dan info tunggakan.
 */
const akhiriHunian = async (penghuniId, tanggalKeluar) => {
  if (!POLA_TANGGAL.test(tanggalKeluar || '')) {
    throw buatGalat(400, 'Tanggal keluar wajib diisi (format YYYY-MM-DD)');
  }

  const client = await penghuniRepo.buatKoneksiTransaksi();
  try {
    await client.query('BEGIN');

    const h = await penghuniRepo.cariHunianAktifUntukKeluar(client, penghuniId, tanggalKeluar);
    if (!h) {
      await client.query('ROLLBACK');
      throw buatGalat(404, 'Penghuni tidak punya hunian aktif');
    }
    if (h.sebelum_masuk) {
      await client.query('ROLLBACK');
      throw buatGalat(400, 'Tanggal keluar tidak boleh sebelum tanggal masuk');
    }

    await penghuniRepo.selesaikanHunian(client, h.hunian_id, tanggalKeluar);
    await penghuniRepo.nonaktifkanAkun(client, h.akun_id);
    await penghuniRepo.kosongkanKamarJikaTidakAdaPenghuni(client, h.kamar_id);
    const jumlahTunggakan = await penghuniRepo.hitungTunggakanHunian(client, h.hunian_id);

    await client.query('COMMIT');
    return {
      pesan: `Hunian ${h.nama} diakhiri. Akun dinonaktifkan.`,
      data: { tagihan_belum_lunas: jumlahTunggakan },
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

/**
 * Mereset password akun penghuni menjadi password sementara acak yang baru.
 * @param {number|string} penghuniId - ID penghuni yang password-nya akan direset.
 * @returns {Promise<{pesan: string, data: {email: string, password_sementara: string}}>} Pesan hasil dan kredensial baru.
 */
const resetPassword = async (penghuniId) => {
  const passwordSementara = buatPasswordSementara();
  const hash = await bcrypt.hash(passwordSementara, 10);

  const hasil = await penghuniRepo.resetPasswordPenghuni(penghuniId, hash);
  if (!hasil) {
    throw buatGalat(404, 'Penghuni tidak ditemukan');
  }

  return {
    pesan: !hasil.is_active
      ? `Password ${hasil.nama} direset, tetapi akunnya nonaktif (sudah keluar) sehingga tetap tidak bisa login`
      : `Password ${hasil.nama} berhasil direset`,
    data: { email: hasil.email, password_sementara: passwordSementara },
  };
};

module.exports = {
  ambilDaftar,
  tambahPenghuni,
  akhiriHunian,
  resetPassword,
};

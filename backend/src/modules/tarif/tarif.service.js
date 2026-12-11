const { hariIniWIB, jatuhTempoKe, periodeKe } = require('../../utils/tanggal');
const {
  cariTarif, normalisasiTipe, potonganUntuk, durasiEfektif, hitungNominal, DURASI_BAWAAN,
} = require('../../services/tagihanService');
const repo = require('./tarif.repository');

// Galat bisnis terstruktur dengan kode status HTTP dan pesan yang aman dikembalikan ke klien
class GalatBisnis extends Error {
  // Inisialisasi objek error dengan kode status HTTP dan pesan kesalahan
  constructor(status, pesan) {
    super(pesan);
    this.status = status;
  }
}

// Validasi apakah string berformat YYYY-MM-DD dan merupakan tanggal kalender yang nyata
const tanggalValid = (t) => {
  if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const [y, m, d] = t.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

// Validasi apakah nilai merupakan bilangan bulat positif dalam rentang integer 32-bit PostgreSQL
const idValid = (v) => /^\d+$/.test(String(v)) && Number(v) > 0 && Number(v) <= 2147483647;

// Hitung rincian harga, diskon, dan nominal per tagihan untuk kombinasi kamar, tanggal masuk, dan paket durasi tertentu
const hitungHarga = async (db, { ac, tipe, tanggalMasuk, hargaBulananKamar, durasiDipilih }) => {
  const tarif = await cariTarif(db, { ac, tipe, tanggalMasuk });
  const diizinkan = tarif ? tarif.durasi_diizinkan : DURASI_BAWAAN;
  const durasi = durasiEfektif(durasiDipilih, diizinkan);
  const hargaPerBulan = tarif ? tarif.harga_per_bulan : Number(hargaBulananKamar);
  const potongan = tarif ? potonganUntuk(tarif.diskon, durasi) : 0;
  return {
    ada_tarif: !!tarif,
    tarif_berlaku_mulai: tarif ? tarif.berlaku_mulai : null,
    durasi_diizinkan: diizinkan,
    durasi_bulan: durasi,
    harga_per_bulan: hargaPerBulan,
    potongan_per_bulan: potongan,
    harga_per_bulan_setelah_diskon: hargaPerBulan - potongan,
    jumlah_per_tagihan: hitungNominal({ hargaPerBulan, potonganPerBulan: potongan, jumlahBulan: durasi }),
  };
};

// Ambil seluruh daftar tarif beserta tanggal hari ini (WIB) dan format angka yang sesuai
const daftarTarif = async () => {
  const rows = await repo.ambilSemuaTarif();
  return {
    hari_ini: hariIniWIB(),
    tarif: rows.map((r) => ({
      ...r,
      tarif_id: Number(r.tarif_id),
      harga_per_bulan: Number(r.harga_per_bulan),
      durasi_diizinkan: r.durasi_diizinkan.map(Number),
    })),
  };
};

// Hitung pratinjau tarif, diskon paket, dan 3 jadwal jatuh tempo pertama berdasarkan parameter query (kamar_id, tanggal_masuk, durasi_bulan)
const pratinjauTarif = async (query) => {
  const { kamar_id: kamarId, tanggal_masuk: tanggalMasuk } = query;
  const durasiDipilih = query.durasi_bulan === undefined ? 1 : query.durasi_bulan;
  if (!idValid(kamarId)) throw new GalatBisnis(400, 'kamar_id tidak valid');
  if (!tanggalValid(tanggalMasuk)) {
    throw new GalatBisnis(400, 'tanggal_masuk harus berformat YYYY-MM-DD dan berupa tanggal yang nyata');
  }
  if (!/^\d+$/.test(String(durasiDipilih)) || !DURASI_BAWAAN.includes(Number(durasiDipilih))) {
    throw new GalatBisnis(400, `durasi_bulan harus salah satu dari ${DURASI_BAWAAN.join(', ')}`);
  }

  const kamar = await repo.ambilKamarById(Number(kamarId));
  if (!kamar) throw new GalatBisnis(404, 'Kamar tidak ditemukan');

  const harga = await hitungHarga(repo.pool, {
    ac: kamar.ac,
    tipe: kamar.tipe,
    tanggalMasuk,
    hargaBulananKamar: kamar.harga_bulanan,
    durasiDipilih: Number(durasiDipilih),
  });

  const jadwal = [];
  let m = 0;
  for (let i = 0; i < 3; i++) {
    jadwal.push({ jatuh_tempo: jatuhTempoKe(tanggalMasuk, m), periode: periodeKe(tanggalMasuk, m), jumlah_bulan: harga.durasi_bulan });
    m += harga.durasi_bulan;
  }

  return {
    kamar: kamar.nomor_kamar,
    ac: kamar.ac,
    tipe: normalisasiTipe(kamar.tipe),
    tanggal_masuk: tanggalMasuk,
    ...harga,
    jadwal,
  };
};

// Ubah status AC pada kamar tertentu dan kembalikan info kamar beserta jumlah tagihan yang belum lunas
const ubahAcKamar = async (kamarId, body) => {
  if (!idValid(kamarId)) throw new GalatBisnis(400, 'ID kamar tidak valid');
  const ac = body && body.ac;
  if (typeof ac !== 'boolean') throw new GalatBisnis(400, 'Isian "ac" harus true atau false');

  const kamar = await repo.ubahStatusAcKamar(Number(kamarId), ac);
  if (!kamar) throw new GalatBisnis(404, 'Kamar tidak ditemukan');

  const tagihanBelumLunas = await repo.hitungTagihanBelumLunas(Number(kamarId));
  return {
    kamar,
    data: {
      ...kamar,
      tagihan_belum_lunas: tagihanBelumLunas,
      catatan: 'Perubahan hanya memengaruhi tagihan yang belum terbit. Tagihan yang sudah terbit tidak berubah.',
    },
  };
};

// Ubah paket durasi bayar (bulan) untuk hunian aktif, cek apakah penghuni memegang tagihan kamar, dan hitung ulang rincian harganya
const ubahPaketHunian = async (hunianId, body) => {
  if (!idValid(hunianId)) throw new GalatBisnis(400, 'ID hunian tidak valid');
  const durasi = body && body.durasi_bulan;
  if (!Number.isInteger(durasi) || !DURASI_BAWAAN.includes(durasi)) {
    throw new GalatBisnis(400, `durasi_bulan harus salah satu dari ${DURASI_BAWAAN.join(', ')}`);
  }

  const h = await repo.ambilHunianById(Number(hunianId));
  if (!h) throw new GalatBisnis(404, 'Hunian tidak ditemukan');
  if (h.status !== 'aktif') throw new GalatBisnis(409, 'Hunian ini sudah tidak aktif');

  const tarif = await cariTarif(repo.pool, { ac: h.ac, tipe: h.tipe, tanggalMasuk: h.tanggal_masuk });
  const diizinkan = tarif ? tarif.durasi_diizinkan : DURASI_BAWAAN;
  if (!diizinkan.includes(durasi)) {
    throw new GalatBisnis(400, `Paket ${durasi} bulan tidak tersedia untuk kamar ini. Pilihan: ${diizinkan.join(', ')} bulan`);
  }

  await repo.ubahDurasiPaketHunian(Number(hunianId), durasi);

  // Apakah hunian ini yang sedang memegang tagihan kamar? (penghuni aktif tertua)
  const adaLebihTua = await repo.cekPenghuniLebihTua(h.kamar_id, Number(hunianId), h.tanggal_masuk);
  const memegangTagihan = !adaLebihTua;

  const harga = await hitungHarga(repo.pool, {
    ac: h.ac,
    tipe: h.tipe,
    tanggalMasuk: h.tanggal_masuk,
    hargaBulananKamar: h.harga_bulanan,
    durasiDipilih: durasi,
  });

  return {
    nomorKamar: h.nomor_kamar,
    durasi,
    data: {
      hunian_id: h.hunian_id,
      nomor_kamar: h.nomor_kamar,
      durasi_bulan: durasi,
      memegang_tagihan: memegangTagihan,
      harga_per_bulan: harga.harga_per_bulan,
      potongan_per_bulan: harga.potongan_per_bulan,
      jumlah_per_tagihan: harga.jumlah_per_tagihan,
      catatan: memegangTagihan
        ? 'Berlaku mulai tagihan berikutnya yang belum terbit. Tagihan yang sudah terbit tidak berubah.'
        : 'Penghuni lain yang masuk lebih dulu memegang tagihan kamar ini. Paket ini baru dipakai bila ia sudah keluar.',
    },
  };
};

module.exports = { GalatBisnis, daftarTarif, pratinjauTarif, ubahAcKamar, ubahPaketHunian };

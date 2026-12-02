const pool = require('../../config/db');
const { hariIniWIB, jatuhTempoKe, periodeKe } = require('../../utils/tanggal');
const {
  cariTarif, normalisasiTipe, potonganUntuk, durasiEfektif, hitungNominal, DURASI_BAWAAN,
} = require('../../services/tagihanService');

const tanggalValid = (t) => {
  if (typeof t !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const [y, m, d] = t.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
const idValid = (v) => /^\d+$/.test(String(v)) && Number(v) > 0 && Number(v) <= 2147483647;
const galat500 = (res, err) => {
  console.error(err);
  return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
};

// Hitung harga untuk satu kombinasi kamar, tanggal masuk, dan paket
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

// GET /tarif  (pemilik, penjaga): semua tarif (lama dan baru) beserta diskon paketnya
const daftarTarif = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT t.tarif_id, t.ac, t.tipe, t.harga_per_bulan::bigint AS harga_per_bulan,
              to_char(t.berlaku_mulai, 'YYYY-MM-DD') AS berlaku_mulai, t.durasi_diizinkan,
              COALESCE((SELECT json_agg(json_build_object('durasi_bulan', d.durasi_bulan,
                                                          'potongan_per_bulan', d.potongan_per_bulan::bigint)
                                        ORDER BY d.durasi_bulan)
                          FROM tarif_diskon d WHERE d.tarif_id = t.tarif_id), '[]'::json) AS diskon
         FROM tarif t ORDER BY t.ac, t.tipe, t.berlaku_mulai`
    );
    return res.json({
      sukses: true,
      pesan: 'Daftar tarif berhasil dimuat',
      data: {
        hari_ini: hariIniWIB(),
        tarif: rows.map((r) => ({ ...r, tarif_id: Number(r.tarif_id), harga_per_bulan: Number(r.harga_per_bulan), durasi_diizinkan: r.durasi_diizinkan.map(Number) })),
      },
    });
  } catch (err) {
    return galat500(res, err);
  }
};

// GET /tarif/hitung?kamar_id=&tanggal_masuk=&durasi_bulan=  (pemilik): pratinjau harga dan jadwal bayar
const pratinjauTarif = async (req, res) => {
  try {
    const { kamar_id: kamarId, tanggal_masuk: tanggalMasuk } = req.query;
    const durasiDipilih = req.query.durasi_bulan === undefined ? 1 : req.query.durasi_bulan;
    if (!idValid(kamarId)) return res.status(400).json({ sukses: false, pesan: 'kamar_id tidak valid' });
    if (!tanggalValid(tanggalMasuk)) return res.status(400).json({ sukses: false, pesan: 'tanggal_masuk harus berformat YYYY-MM-DD dan berupa tanggal yang nyata' });
    if (!/^\d+$/.test(String(durasiDipilih)) || !DURASI_BAWAAN.includes(Number(durasiDipilih))) {
      return res.status(400).json({ sukses: false, pesan: `durasi_bulan harus salah satu dari ${DURASI_BAWAAN.join(', ')}` });
    }
    const { rows } = await pool.query('SELECT kamar_id, nomor_kamar, tipe, ac, harga_bulanan FROM kamar WHERE kamar_id = $1', [Number(kamarId)]);
    const kamar = rows[0];
    if (!kamar) return res.status(404).json({ sukses: false, pesan: 'Kamar tidak ditemukan' });

    const harga = await hitungHarga(pool, {
      ac: kamar.ac, tipe: kamar.tipe, tanggalMasuk, hargaBulananKamar: kamar.harga_bulanan, durasiDipilih: Number(durasiDipilih),
    });
    const jadwal = [];
    let m = 0;
    for (let i = 0; i < 3; i++) {
      jadwal.push({ jatuh_tempo: jatuhTempoKe(tanggalMasuk, m), periode: periodeKe(tanggalMasuk, m), jumlah_bulan: harga.durasi_bulan });
      m += harga.durasi_bulan;
    }
    return res.json({
      sukses: true,
      pesan: 'Pratinjau tarif berhasil dihitung',
      data: { kamar: kamar.nomor_kamar, ac: kamar.ac, tipe: normalisasiTipe(kamar.tipe), tanggal_masuk: tanggalMasuk, ...harga, jadwal },
    });
  } catch (err) {
    return galat500(res, err);
  }
};

// PATCH /tarif/kamar/:kamarId/ac  body: { ac: true | false }  (pemilik)
const ubahAcKamar = async (req, res) => {
  try {
    const { kamarId } = req.params;
    if (!idValid(kamarId)) return res.status(400).json({ sukses: false, pesan: 'ID kamar tidak valid' });
    const ac = req.body && req.body.ac;
    if (typeof ac !== 'boolean') return res.status(400).json({ sukses: false, pesan: 'Isian "ac" harus true atau false' });

    const { rows } = await pool.query(
      'UPDATE kamar SET ac = $1 WHERE kamar_id = $2 RETURNING kamar_id, nomor_kamar, tipe, ac',
      [ac, Number(kamarId)]
    );
    if (!rows[0]) return res.status(404).json({ sukses: false, pesan: 'Kamar tidak ditemukan' });

    const belumBayar = await pool.query(
      `SELECT count(*)::int AS jumlah FROM tagihan t JOIN hunian h ON h.hunian_id = t.hunian_id
        WHERE h.kamar_id = $1 AND t.status IN ('belum_bayar', 'terlambat', 'sebagian')`,
      [Number(kamarId)]
    );
    return res.json({
      sukses: true,
      pesan: `Kamar ${rows[0].nomor_kamar} ditandai ${ac ? 'memakai AC' : 'tanpa AC'}`,
      data: {
        ...rows[0],
        tagihan_belum_lunas: belumBayar.rows[0].jumlah,
        catatan: 'Perubahan hanya memengaruhi tagihan yang belum terbit. Tagihan yang sudah terbit tidak berubah.',
      },
    });
  } catch (err) {
    return galat500(res, err);
  }
};

// PATCH /tarif/hunian/:hunianId/paket  body: { durasi_bulan: 1 | 2 | 3 | 6 }  (pemilik)
// Paket baru berlaku untuk tagihan berikutnya yang belum terbit (tagihan yang sudah terbit tidak berubah),
// jadi perubahan otomatis dimulai di awal blok pembayaran berikutnya.
const ubahPaketHunian = async (req, res) => {
  try {
    const { hunianId } = req.params;
    if (!idValid(hunianId)) return res.status(400).json({ sukses: false, pesan: 'ID hunian tidak valid' });
    const durasi = req.body && req.body.durasi_bulan;
    if (!Number.isInteger(durasi) || !DURASI_BAWAAN.includes(durasi)) {
      return res.status(400).json({ sukses: false, pesan: `durasi_bulan harus salah satu dari ${DURASI_BAWAAN.join(', ')}` });
    }

    const { rows } = await pool.query(
      `SELECT h.hunian_id, h.status, h.kamar_id, to_char(h.tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
              h.durasi_bayar_bulan, k.nomor_kamar, k.tipe, k.ac, k.harga_bulanan
         FROM hunian h JOIN kamar k ON k.kamar_id = h.kamar_id WHERE h.hunian_id = $1`,
      [Number(hunianId)]
    );
    const h = rows[0];
    if (!h) return res.status(404).json({ sukses: false, pesan: 'Hunian tidak ditemukan' });
    if (h.status !== 'aktif') return res.status(409).json({ sukses: false, pesan: 'Hunian ini sudah tidak aktif' });

    const tarif = await cariTarif(pool, { ac: h.ac, tipe: h.tipe, tanggalMasuk: h.tanggal_masuk });
    const diizinkan = tarif ? tarif.durasi_diizinkan : DURASI_BAWAAN;
    if (!diizinkan.includes(durasi)) {
      return res.status(400).json({ sukses: false, pesan: `Paket ${durasi} bulan tidak tersedia untuk kamar ini. Pilihan: ${diizinkan.join(', ')} bulan` });
    }

    await pool.query('UPDATE hunian SET durasi_bayar_bulan = $1 WHERE hunian_id = $2', [durasi, Number(hunianId)]);

    // Apakah hunian ini yang sedang memegang tagihan kamar? (penghuni aktif tertua)
    const lebihTua = await pool.query(
      `SELECT 1 FROM hunian WHERE kamar_id = $1 AND status = 'aktif' AND hunian_id <> $2
          AND (tanggal_masuk < $3::date OR (tanggal_masuk = $3::date AND hunian_id < $2)) LIMIT 1`,
      [h.kamar_id, Number(hunianId), h.tanggal_masuk]
    );
    const memegangTagihan = lebihTua.rows.length === 0;
    const harga = await hitungHarga(pool, {
      ac: h.ac, tipe: h.tipe, tanggalMasuk: h.tanggal_masuk, hargaBulananKamar: h.harga_bulanan, durasiDipilih: durasi,
    });
    return res.json({
      sukses: true,
      pesan: `Paket bayar kamar ${h.nomor_kamar} diubah menjadi ${durasi} bulan`,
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
    });
  } catch (err) {
    return galat500(res, err);
  }
};

module.exports = { daftarTarif, pratinjauTarif, ubahAcKamar, ubahPaketHunian };

const { ambilPengaturan, ubahPengaturan, kirimPengingat } = require('../../services/pengingatService');

const MAKS_HARI = 14;

// GET /pengingat/pengaturan
const lihatPengaturan = async (req, res) => {
  try {
    const { id, ...data } = await ambilPengaturan();
    return res.json({ sukses: true, pesan: 'Pengaturan pengingat berhasil dimuat', data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// PUT /pengingat/pengaturan  body: { hari_sebelum_jatuh_tempo?, jam_kirim?, is_active? }
const simpanPengaturan = async (req, res) => {
  try {
    const { hari_sebelum_jatuh_tempo: hari, jam_kirim: jam, is_active: aktif } = req.body || {};
    const perubahan = {};
    if (hari !== undefined) {
      if (!Number.isInteger(hari) || hari < 1 || hari > MAKS_HARI) {
        return res.status(400).json({ sukses: false, pesan: `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}` });
      }
      perubahan.hari_sebelum_jatuh_tempo = hari;
    }
    if (jam !== undefined) {
      if (typeof jam !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(jam)) {
        return res.status(400).json({ sukses: false, pesan: 'Jam kirim harus berformat HH:MM (contoh 08:00)' });
      }
      perubahan.jam_kirim = jam;
    }
    if (aktif !== undefined) {
      if (typeof aktif !== 'boolean') {
        return res.status(400).json({ sukses: false, pesan: 'is_active harus true atau false' });
      }
      perubahan.is_active = aktif;
    }
    if (Object.keys(perubahan).length === 0) {
      return res.status(400).json({ sukses: false, pesan: 'Tidak ada pengaturan yang diubah' });
    }
    const data = await ubahPengaturan(perubahan);
    return res.json({ sukses: true, pesan: 'Pengaturan pengingat disimpan', data });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

// POST /pengingat/kirim  body: { tagihan_id? }  -> tombol "Kirim pengingat sekarang" milik pemilik.
// Mengabaikan jam kirim dan status aktif. Tanpa tagihan_id: hanya tagihan jatuh tempo dalam N hari (hari_sebelum_jatuh_tempo,
// bawaan = pengaturan) plus yang sudah terlambat. Dengan tagihan_id: tagihan itu saja, tanpa jendela. Tetap melewati tagihan lunas / menunggu verifikasi
// dan tetap maksimal satu pengingat per tagihan per hari (sama seperti cron).
const kirimManual = async (req, res) => {
  try {
    const { tagihan_id: id, hari_sebelum_jatuh_tempo: hari } = req.body || {};
    if (id !== undefined && (!Number.isInteger(id) || id <= 0)) {
      return res.status(400).json({ sukses: false, pesan: 'tagihan_id tidak valid' });
    }
    if (hari !== undefined && (!Number.isInteger(hari) || hari < 1 || hari > MAKS_HARI)) {
      return res.status(400).json({ sukses: false, pesan: `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}` });
    }
    const hasil = await kirimPengingat({ tagihanId: id ?? null, paksa: true, hari: hari ?? null });
    let pesan = `${hasil.terkirim} pengingat terkirim`;
    if (hasil.sudah_dikirim_hari_ini) pesan += `, ${hasil.sudah_dikirim_hari_ini} sudah dikirim hari ini`;
    if (id !== undefined && hasil.terkirim === 0 && hasil.sudah_dikirim_hari_ini === 0) {
      pesan = 'Tagihan tidak ditemukan, sudah lunas, atau sedang menunggu verifikasi';
    }
    return res.json({ sukses: true, pesan, data: { terkirim: hasil.terkirim, sudah_dikirim_hari_ini: hasil.sudah_dikirim_hari_ini, ditemukan: hasil.ditemukan, hari: hasil.hari } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ sukses: false, pesan: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { lihatPengaturan, simpanPengaturan, kirimManual };

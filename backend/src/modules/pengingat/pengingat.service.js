const { ambilPengaturan, ubahPengaturan, kirimPengingat } = require('../../services/pengingatService');

const MAKS_HARI = 14;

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
 * Mengambil pengaturan pengingat tagihan saat ini tanpa menyertakan kolom `id`.
 * @returns {Promise<Object>} Objek pengaturan pengingat (hari_sebelum_jatuh_tempo, jam_kirim, is_active).
 */
const lihatPengaturan = async () => {
  const { id, ...data } = await ambilPengaturan();
  return data;
};

/**
 * Memvalidasi dan menyimpan perubahan pengaturan pengingat tagihan otomatis.
 * @param {Object} body - Data perubahan pengaturan (`hari_sebelum_jatuh_tempo`, `jam_kirim`, `is_active`).
 * @returns {Promise<Object>} Data pengaturan pengingat yang telah diperbarui.
 */
const simpanPengaturan = async (body) => {
  const { hari_sebelum_jatuh_tempo: hari, jam_kirim: jam, is_active: aktif } = body || {};
  const perubahan = {};

  if (hari !== undefined) {
    if (!Number.isInteger(hari) || hari < 1 || hari > MAKS_HARI) {
      throw buatGalat(400, `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`);
    }
    perubahan.hari_sebelum_jatuh_tempo = hari;
  }
  if (jam !== undefined) {
    if (typeof jam !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(jam)) {
      throw buatGalat(400, 'Jam kirim harus berformat HH:MM (contoh 08:00)');
    }
    perubahan.jam_kirim = jam;
  }
  if (aktif !== undefined) {
    if (typeof aktif !== 'boolean') {
      throw buatGalat(400, 'is_active harus true atau false');
    }
    perubahan.is_active = aktif;
  }
  if (Object.keys(perubahan).length === 0) {
    throw buatGalat(400, 'Tidak ada pengaturan yang diubah');
  }

  return ubahPengaturan(perubahan);
};

/**
 * Mengirimkan pengingat tagihan secara manual untuk tagihan tertentu atau seluruh tagihan sesuai jadwal.
 * @param {Object} body - Parameter opsional `tagihan_id` dan `hari_sebelum_jatuh_tempo`.
 * @returns {Promise<{pesan: string, data: Object}>} Pesan ringkasan pengiriman dan statistik hasil.
 */
const kirimManual = async (body) => {
  const { tagihan_id: id, hari_sebelum_jatuh_tempo: hari } = body || {};
  if (id !== undefined && (!Number.isInteger(id) || id <= 0)) {
    throw buatGalat(400, 'tagihan_id tidak valid');
  }
  if (hari !== undefined && (!Number.isInteger(hari) || hari < 1 || hari > MAKS_HARI)) {
    throw buatGalat(400, `Hari sebelum jatuh tempo harus bilangan bulat 1 sampai ${MAKS_HARI}`);
  }

  const hasil = await kirimPengingat({ tagihanId: id ?? null, paksa: true, hari: hari ?? null });
  let pesan = `${hasil.terkirim} pengingat terkirim`;
  if (hasil.sudah_dikirim_hari_ini) pesan += `, ${hasil.sudah_dikirim_hari_ini} sudah dikirim hari ini`;
  if (id !== undefined && hasil.terkirim === 0 && hasil.sudah_dikirim_hari_ini === 0) {
    pesan = 'Tagihan tidak ditemukan, sudah lunas, atau sedang menunggu verifikasi';
  }

  return {
    pesan,
    data: {
      terkirim: hasil.terkirim,
      sudah_dikirim_hari_ini: hasil.sudah_dikirim_hari_ini,
      ditemukan: hasil.ditemukan,
      hari: hasil.hari,
    },
  };
};

module.exports = {
  lihatPengaturan,
  simpanPengaturan,
  kirimManual,
};

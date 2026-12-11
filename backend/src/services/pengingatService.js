const pool = require('../config/db');
const { hariIniWIB } = require('../utils/tanggal');
const { kirimNotifikasi, akunPenghuniKamar } = require('./notifikasiService');

const DEFAULT_PENGATURAN = { hari_sebelum_jatuh_tempo: 3, jam_kirim: '08:00' };
const KANAL = 'aplikasi';

// Format waktu menjadi string "HH:MM" berdasarkan zona waktu WIB (Asia/Jakarta).
const jamSekarangWIB = (sekarang = new Date()) => {
  const bagian = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(sekarang);
  // Ambil nilai komponen waktu tertentu ('hour' atau 'minute') dari hasil formatToParts.
  const ambil = (t) => bagian.find((b) => b.type === t).value;
  return `${ambil('hour')}:${ambil('minute')}`;
};

// Hitung selisih hari kalender (b - a) untuk dua string tanggal berformat "YYYY-MM-DD".
const selisihHari = (a, b) => {
  // Konversi string "YYYY-MM-DD" menjadi timestamp UTC tengah malam.
  const ke = (t) => { const [y, m, d] = t.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((ke(b) - ke(a)) / 86400000);
};

// Format angka nominal menjadi string mata uang Rupiah (contoh: "Rp1.500.000").
const rupiah = (n) => `Rp${Number(n).toLocaleString('id-ID')}`;

// Petakan baris tabel pengaturan_pengingat menjadi objek pengaturan yang rapi untuk API.
const petakanPengaturan = (r) => ({
  hari_sebelum_jatuh_tempo: r.hari_sebelum_jatuh_tempo,
  jam_kirim: r.jam_kirim ? String(r.jam_kirim).slice(0, 5) : DEFAULT_PENGATURAN.jam_kirim,
  is_active: r.is_active,
  kanal: r.kanal,
});

// Ambil pengaturan pengingat (satu baris). Jika tabel masih kosong, buat baris baru dengan nilai awal.
// Dikunci dengan advisory lock supaya dua permintaan pertama tidak membuat dua baris; mengembalikan { id, ...pengaturan }.
const ambilPengaturan = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(7003)');
    let { rows } = await client.query('SELECT * FROM pengaturan_pengingat ORDER BY pengaturan_id LIMIT 1');
    if (!rows[0]) {
      ({ rows } = await client.query(
        `INSERT INTO pengaturan_pengingat (hari_sebelum_jatuh_tempo, jam_kirim)
         VALUES ($1, $2) RETURNING *`,
        [DEFAULT_PENGATURAN.hari_sebelum_jatuh_tempo, DEFAULT_PENGATURAN.jam_kirim]
      ));
    }
    await client.query('COMMIT');
    return { id: rows[0].pengaturan_id, ...petakanPengaturan(rows[0]) };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
};

// Perbarui pengaturan pengingat dengan nilai baru pada field yang dikirim, lalu kembalikan pengaturan terbaru.
const ubahPengaturan = async (perubahan) => {
  const lama = await ambilPengaturan();
  const { rows } = await pool.query(
    `UPDATE pengaturan_pengingat
        SET hari_sebelum_jatuh_tempo = $2, jam_kirim = $3, is_active = $4, updated_at = now()
      WHERE pengaturan_id = $1 RETURNING *`,
    [
      lama.id,
      perubahan.hari_sebelum_jatuh_tempo ?? lama.hari_sebelum_jatuh_tempo,
      perubahan.jam_kirim ?? lama.jam_kirim,
      perubahan.is_active ?? lama.is_active,
    ]
  );
  return petakanPengaturan(rows[0]);
};

// Tandai tagihan yang lewat jatuh tempo (dan masih berstatus "belum_bayar") sebagai "terlambat".
// Status "sebagian" dan "lunas" tidak disentuh; mengembalikan jumlah tagihan yang diperbarui.
const tandaiTerlambat = async (hariIni = hariIniWIB()) => {
  const { rowCount } = await pool.query(
    `UPDATE tagihan SET status = 'terlambat', updated_at = now()
      WHERE status = 'belum_bayar' AND jatuh_tempo < $1::date`,
    [hariIni]
  );
  return rowCount;
};

// Kirim pengingat. Dipakai bersama oleh cron dan tombol manual, jadi aturan dan pencegahan ganda sama.
// Syarat otomatis: pengingat aktif, jam WIB sekarang >= jam_kirim, dan hari ini >= jatuh tempo - N hari.
// Tagihan lunas atau sedang menunggu verifikasi dilewati. Satu tagihan paling banyak satu pengingat per hari
// (dijaga indeks unik di pengingat_log, bukan sekadar pengecekan).
// Opsi:
//   tagihanId = satu tagihan saja (tombol per tagihan: jendela hari diabaikan, pemilik sudah memilih tagihannya);
//   paksa     = abaikan jam kirim dan status aktif (tombol manual). Untuk pengiriman massal, jendela hari TETAP
//               berlaku: yang dikirim hanya tagihan jatuh tempo dalam N hari ke depan + yang sudah terlambat;
//   hari      = timpa N hari untuk satu kali kirim saja (tidak disimpan ke pengaturan).
// Mengembalikan ringkasan { terkirim, sudah_dikirim_hari_ini, ditemukan?, hari?, dilewati }.
const kirimPengingat = async ({ sekarang = new Date(), tagihanId = null, paksa = false, hari = null } = {}) => {
  const pengaturan = await ambilPengaturan();
  const jendelaHari = hari ?? pengaturan.hari_sebelum_jatuh_tempo;
  const abaikanJendela = paksa && tagihanId !== null;
  if (!paksa && !pengaturan.is_active) return { terkirim: 0, sudah_dikirim_hari_ini: 0, dilewati: 'nonaktif' };
  if (!paksa && jamSekarangWIB(sekarang) < pengaturan.jam_kirim) {
    return { terkirim: 0, sudah_dikirim_hari_ini: 0, dilewati: 'belum_jam_kirim' };
  }

  const hariIni = hariIniWIB(sekarang);
  const { rows: kandidat } = await pool.query(
    `SELECT t.tagihan_id, t.periode, to_char(t.jatuh_tempo, 'YYYY-MM-DD') AS jatuh_tempo, t.jumlah,
            h.kamar_id, k.nomor_kamar
       FROM tagihan t
       JOIN hunian h ON h.hunian_id = t.hunian_id
       JOIN kamar k ON k.kamar_id = h.kamar_id
      WHERE t.status IN ('belum_bayar', 'terlambat', 'sebagian')
        AND NOT EXISTS (SELECT 1 FROM pembayaran p WHERE p.tagihan_id = t.tagihan_id AND p.status = 'menunggu_verifikasi')
        AND EXISTS (SELECT 1 FROM hunian hp WHERE hp.kamar_id = h.kamar_id AND hp.status = 'aktif'
                      AND (hp.hunian_id = t.hunian_id OR hp.tanggal_masuk <= t.jatuh_tempo))
        AND ($1::int IS NULL OR t.tagihan_id = $1::int)
        AND ($2::boolean OR t.jatuh_tempo - $3::int <= $4::date)
      ORDER BY t.jatuh_tempo, t.tagihan_id`,
    [tagihanId, abaikanJendela, jendelaHari, hariIni]
  );

  let terkirim = 0;
  let sudahAda = 0;
  for (const t of kandidat) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const ins = await client.query(
        `INSERT INTO pengingat_log (tagihan_id, kanal, status_kirim) VALUES ($1, $2, 'terkirim')
         ON CONFLICT DO NOTHING RETURNING tagihan_id`,
        [t.tagihan_id, KANAL]
      );
      if (!ins.rows[0]) { // hari ini sudah pernah dikirim
        await client.query('ROLLBACK');
        sudahAda++;
        continue;
      }
      const sisa = selisihHari(hariIni, t.jatuh_tempo);
      const waktu = sisa > 0 ? `jatuh tempo ${sisa} hari lagi` : sisa === 0 ? 'jatuh tempo hari ini' : `terlambat ${-sisa} hari`;
      const jumlahPenerima = await kirimNotifikasi(client, await akunPenghuniKamar(client, t.kamar_id), {
        judul: `Pengingat: sewa kamar ${t.nomor_kamar} ${waktu}`,
        pesan: `Sewa kamar ${t.nomor_kamar} sebesar ${rupiah(t.jumlah)} jatuh tempo ${t.jatuh_tempo}. Silakan bayar dan unggah bukti transfer.`,
        tipe: 'tagihan',
        tautan: { penghuni: '/penghuni/tagihan' },
      });
      if (jumlahPenerima === 0) { // tidak ada penghuni aktif untuk diberi tahu: jangan dicatat sebagai terkirim
        await client.query('ROLLBACK');
        continue;
      }
      await client.query('COMMIT');
      terkirim++;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }
  return { terkirim, sudah_dikirim_hari_ini: sudahAda, ditemukan: kandidat.length, hari: jendelaHari, dilewati: null };
};

module.exports = {
  jamSekarangWIB, selisihHari, ambilPengaturan, ubahPengaturan, tandaiTerlambat, kirimPengingat,
};

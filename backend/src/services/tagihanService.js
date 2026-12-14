const pool = require('../config/db');
const { hariIniWIB, tambahHari, labelPeriode, jatuhTempoKe, periodeKe, selisihPeriode } = require('../utils/tanggal');
const { kirimNotifikasi, akunPenghuniKamar } = require('./notifikasiService');

const JENDELA_HARI = 7; // tagihan terbit paling cepat 7 hari sebelum jatuh tempo
const TOLERANSI_HARI = 7; // tagihan pertama yang terlambat dicatat <= 7 hari tetap diterbitkan

// Kelompokkan daftar riwayat hunian (yang sudah urut tanggal_masuk) untuk mengambil rantai hunian berkesinambungan terakhir
// (tanpa jeda kosong antar penghuni) sebagai dasar menentukan tanggal jangkar tagihan kamar.
const cariRantaiTerakhir = (daftar) => {
  let rantai = [];
  let akhir = null; // null = masih ada yang tinggal (tanpa tanggal keluar)
  for (const h of daftar) {
    if (rantai.length === 0) {
      rantai = [h];
      akhir = h.tanggal_keluar;
    } else if (akhir === null || h.tanggal_masuk <= akhir) {
      rantai.push(h);
      akhir = akhir === null || h.tanggal_keluar === null ? null : (h.tanggal_keluar > akhir ? h.tanggal_keluar : akhir);
    } else {
      rantai = [h];
      akhir = h.tanggal_keluar;
    }
  }
  return rantai;
};


const DURASI_BAWAAN = [1, 2, 3, 6]; // dipakai kalau kamar belum punya baris tarif

// Normalisasi string tipe kamar menjadi 'berdua' atau 'sendiri'.
const normalisasiTipe = (tipe) => (String(tipe || '').toLowerCase().includes('berdua') ? 'berdua' : 'sendiri');
// Format angka nominal menjadi string mata uang Rupiah (contoh: "Rp1.500.000").
const rupiah = (n) => `Rp${Math.round(Number(n)).toLocaleString('id-ID')}`;

// Cari tarif kamar yang berlaku untuk penghuni berdasarkan AC, tipe kamar, dan TANGGAL MASUKNYA (bukan tanggal tagihan).
// Mengembalikan objek tarif beserta daftar durasi dan diskon per durasi, atau null jika tidak ditemukan.
const cariTarif = async (db, { ac, tipe, tanggalMasuk }) => {
  const { rows } = await db.query(
    `SELECT t.tarif_id, t.harga_per_bulan, t.durasi_diizinkan,
            to_char(t.berlaku_mulai, 'YYYY-MM-DD') AS berlaku_mulai,
            COALESCE((SELECT json_object_agg(d.durasi_bulan, d.potongan_per_bulan)
                        FROM tarif_diskon d WHERE d.tarif_id = t.tarif_id), '{}'::json) AS diskon
       FROM tarif t
      WHERE t.ac = $1 AND t.tipe = $2 AND t.berlaku_mulai <= $3::date
      ORDER BY t.berlaku_mulai DESC LIMIT 1`,
    [!!ac, normalisasiTipe(tipe), tanggalMasuk]
  );
  if (!rows[0]) return null;
  const diskon = {};
  for (const [durasi, potongan] of Object.entries(rows[0].diskon)) diskon[Number(durasi)] = Number(potongan);
  return {
    tarif_id: rows[0].tarif_id,
    harga_per_bulan: Number(rows[0].harga_per_bulan),
    durasi_diizinkan: rows[0].durasi_diizinkan.map(Number).sort((x, y) => x - y),
    diskon,
    berlaku_mulai: rows[0].berlaku_mulai,
  };
};

// Potongan per bulan untuk n bulan: potongan milik paket terbesar yang tidak melebihi n
// (4 atau 5 bulan, yang hanya muncul bila blok terpotong, memakai potongan paket 3 bulan).
const potonganUntuk = (diskon, n) => {
  let hasil = 0;
  let paket = 0;
  for (const [durasi, potongan] of Object.entries(diskon || {})) {
    const d = Number(durasi);
    if (d <= n && d > paket) { paket = d; hasil = Number(potongan); }
  }
  return hasil;
};

// Paket yang dipilih dipakai kalau diizinkan untuk tarif itu, kalau tidak dipakai paket terpendek yang diizinkan
// (contoh AC sendiri hanya 2 atau 6 bulan: pilihan 1 bulan menjadi 2 bulan).
const durasiEfektif = (dipilih, diizinkan) => {
  const daftar = diizinkan && diizinkan.length ? diizinkan : DURASI_BAWAAN;
  return daftar.includes(Number(dipilih)) ? Number(dipilih) : Math.min(...daftar);
};

// Hitung total nominal tagihan dari harga per bulan, potongan per bulan, dan jumlah bulan.
const hitungNominal = ({ hargaPerBulan, potonganPerBulan, jumlahBulan }) =>
  (Number(hargaPerBulan) - Number(potonganPerBulan)) * Number(jumlahBulan);

// Hitung daftar blok tagihan baru yang perlu diterbitkan hingga batas jendela terbit (hariIni + JENDELA_HARI),
// dengan melewati bulan yang sudah tercakup di tagihanAda atau terlalu lama sebelum batas toleransi.
const hitungTagihanBaru = ({ tanggalJangkar, tagihanAda, durasi, hariIni }) => {
  const batas = tambahHari(hariIni, JENDELA_HARI);
  const batasLama = tambahHari(hariIni, -TOLERANSI_HARI);
  const panjang = Math.max(1, Number(durasi) || 1);

  const terisi = new Set(); // nomor bulan (sejak tanggal masuk) yang sudah tercakup tagihan
  for (const t of tagihanAda) {
    const awalTagihan = selisihPeriode(tanggalJangkar, t.periode);
    for (let i = 0; i < (Number(t.jumlah_bulan) || 1); i++) terisi.add(awalTagihan + i);
  }
  const awal = terisi.size > 0 ? Math.max(0, Math.min(...terisi)) : null;

  const hasil = [];
  let m = awal === null ? 0 : awal;
  while (m <= 1200) {
    const jatuhTempo = jatuhTempoKe(tanggalJangkar, m);
    if (jatuhTempo > batas) break;
    if (terisi.has(m) || (awal === null && jatuhTempo < batasLama)) { m += 1; continue; }
    let n = 1;
    while (n < panjang && !terisi.has(m + n)) n++;
    hasil.push({ jatuh_tempo: jatuhTempo, periode: periodeKe(tanggalJangkar, m), jumlah_bulan: n });
    for (let i = 0; i < n; i++) terisi.add(m + i);
    m += n;
  }
  return hasil;
};

// Terbitkan tagihan untuk semua kamar yang sedang dihuni. Aman dipanggil berulang atau bersamaan:
// UNIQUE (hunian_id, periode) di database mencegah tagihan ganda, dan notifikasi hanya dikirim
// untuk tagihan yang benar-benar baru. Mengembalikan array ringkasan tagihan yang baru diterbitkan.
const terbitkanTagihan = async (hariIni = hariIniWIB()) => {
  const diterbitkan = [];
  const { rows: daftarKamar } = await pool.query(
    `SELECT DISTINCT k.kamar_id, k.nomor_kamar, k.harga_bulanan, k.ac, k.tipe
       FROM kamar k JOIN hunian h ON h.kamar_id = k.kamar_id
      WHERE h.status = 'aktif'
      ORDER BY k.kamar_id`
  );

  for (const kamar of daftarKamar) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(7001, $1)', [kamar.kamar_id]); // satu proses per kamar

      const { rows: hunian } = await client.query(
        `SELECT hunian_id, to_char(tanggal_masuk, 'YYYY-MM-DD') AS tanggal_masuk,
                to_char(tanggal_keluar, 'YYYY-MM-DD') AS tanggal_keluar, status, durasi_bayar_bulan
           FROM hunian WHERE kamar_id = $1 ORDER BY tanggal_masuk, hunian_id`,
        [kamar.kamar_id]
      );
      const rantai = cariRantaiTerakhir(hunian);
      const penagih = rantai.find((h) => h.status === 'aktif'); // hunian aktif tertua = pemegang tagihan
      if (!penagih) { await client.query('ROLLBACK'); continue; }

      const { rows: ada } = await client.query(
        'SELECT periode, jumlah_bulan FROM tagihan WHERE hunian_id = ANY($1::int[])',
        [rantai.map((h) => h.hunian_id)]
      );

      // Harga mengikuti PENAGIH (penghuni aktif tertua), berdasarkan tanggal masuknya. Penghuni kedua di kamar
      // berdua tidak mengubah harga. Kalau penagih lama keluar, harga berpindah ke tarif penagih baru mulai blok berikutnya.
      const tarif = await cariTarif(client, { ac: kamar.ac, tipe: kamar.tipe, tanggalMasuk: penagih.tanggal_masuk });
      const hargaPerBulan = tarif ? tarif.harga_per_bulan : Number(kamar.harga_bulanan);
      const durasi = durasiEfektif(penagih.durasi_bayar_bulan, tarif ? tarif.durasi_diizinkan : DURASI_BAWAAN);

      const baru = hitungTagihanBaru({
        tanggalJangkar: rantai[0].tanggal_masuk,
        tagihanAda: ada,
        durasi,
        hariIni,
      });

      for (const t of baru) {
        const status = t.jatuh_tempo < hariIni ? 'terlambat' : 'belum_bayar';
        const potongan = tarif ? potonganUntuk(tarif.diskon, t.jumlah_bulan) : 0;
        const jumlah = hitungNominal({ hargaPerBulan, potonganPerBulan: potongan, jumlahBulan: t.jumlah_bulan });
        const ins = await client.query(
          `INSERT INTO tagihan (hunian_id, periode, jatuh_tempo, jumlah, status, jumlah_bulan, harga_per_bulan, potongan_per_bulan)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (hunian_id, periode) DO NOTHING
           RETURNING tagihan_id`,
          [penagih.hunian_id, t.periode, t.jatuh_tempo, jumlah, status, t.jumlah_bulan, hargaPerBulan, potongan]
        );
        if (ins.rows[0]) {
          await kirimNotifikasi(client, await akunPenghuniKamar(client, kamar.kamar_id), {
            judul: `Tagihan sewa ${labelPeriode(t.periode, t.jumlah_bulan)} sudah terbit`,
            pesan: `Tagihan sewa kamar ${kamar.nomor_kamar} sebesar ${rupiah(jumlah)}${t.jumlah_bulan > 1 ? ` untuk ${t.jumlah_bulan} bulan` : ''} jatuh tempo ${t.jatuh_tempo}. Silakan bayar dan unggah bukti transfer.`,
            tipe: 'tagihan',
            tautan: { penghuni: '/penghuni/tagihan' },
          });
          diterbitkan.push({
            tagihan_id: ins.rows[0].tagihan_id, nomor_kamar: kamar.nomor_kamar,
            periode: t.periode, jumlah_bulan: t.jumlah_bulan, jatuh_tempo: t.jatuh_tempo, nominal: jumlah,
          });
        }
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }
  return diterbitkan;
};

// Tentukan status gabungan untuk tampilan UI berdasarkan status tagihan dan status pembayaran terakhir.
const statusUI = (statusTagihan, statusPembayaranTerakhir) => {
  if (statusTagihan === 'lunas') return 'lunas';
  if (statusPembayaranTerakhir === 'menunggu_verifikasi') return 'menunggu_verifikasi';
  if (statusPembayaranTerakhir === 'ditolak') return 'ditolak';
  return 'belum_bayar';
};

// Bentuk label tipe kamar yang mudah dibaca (contoh: "Tipe Sendiri AC" atau "Tipe Berdua").
const labelTipeKamar = (tipe, ac) => {
  const t = String(tipe || '').toLowerCase();
  const akhiran = ac ? ' AC' : '';
  if (t.includes('berdua')) return `Tipe Berdua${akhiran}`;
  if (t.includes('sendiri')) return `Tipe Sendiri${akhiran}`;
  return tipe || '-';
};

// bukti_bayar berisi "sb:<lokasi di bucket>" untuk bukti baru. Data lama (base64 / teks lain) dikembalikan apa adanya.
const AWALAN_BUKTI = 'sb:';

// Ganti lokasi bucket ("sb:...") pada daftar tagihan dengan tautan bertanda tangan Supabase (berlaku 1 jam).
// Dibuat per 100 path, lalu mengembalikan daftar yang telah diperbarui.
const sertakanTautanBukti = async (daftar) => {
  const perlu = daftar.filter((t) => typeof t.bukti_transfer_url === 'string' && t.bukti_transfer_url.startsWith(AWALAN_BUKTI));
  if (perlu.length === 0) return daftar;
  const { supabase, BUCKET_BUKTI } = require('../config/supabase');
  try {
    const paths = perlu.map((t) => t.bukti_transfer_url.slice(AWALAN_BUKTI.length));
    const batch = 100;
    const tautan = [];
    for (let i = 0; i < paths.length; i += batch) {
      const { data, error } = await supabase.storage.from(BUCKET_BUKTI).createSignedUrls(paths.slice(i, i + batch), 3600);
      if (error) throw new Error(error.message);
      tautan.push(...data);
    }
    perlu.forEach((t, i) => { t.bukti_transfer_url = (tautan[i] && tautan[i].signedUrl) || null; });
  } catch (err) {
    console.error('Gagal membuat tautan bukti bayar:', err.message);
    perlu.forEach((t) => { t.bukti_transfer_url = null; });
  }
  return daftar;
};

// Konversi nilai tanggal/waktu menjadi string ISO-8601, atau null jika kosong.
const iso = (v) => (v ? new Date(v).toISOString() : null);

// Petakan satu baris hasil query tagihan dari database ke format respons API frontend.
const petakanTagihan = (r) => {
  const status = statusUI(r.status_db, r.status_pembayaran);
  return {
    id: r.tagihan_id,
    tenant_id: r.tenant_id,
    nama_penghuni: r.nama_penghuni,
    nomor_kamar: r.nomor_kamar,
    tipe_kamar: labelTipeKamar(r.tipe_kamar, r.ac),
    periode: r.periode,
    periode_bulan: labelPeriode(r.periode, r.jumlah_bulan),
    jumlah_bulan: Number(r.jumlah_bulan) || 1,
    harga_per_bulan: r.harga_per_bulan === null || r.harga_per_bulan === undefined ? null : Number(r.harga_per_bulan),
    potongan_per_bulan: Number(r.potongan_per_bulan) || 0,
    jatuh_tempo: r.jatuh_tempo,
    nominal: Number(r.jumlah),
    status,
    status_tagihan: r.status_db,
    pembayaran_id: r.pembayaran_id || null,
    bukti_transfer_url: r.bukti_bayar || null,
    ada_bukti: !!r.ada_bukti,
    tanggal_unggah: iso(r.tanggal_unggah),
    verified_at: status === 'menunggu_verifikasi' ? null : iso(r.diverifikasi_pada),
    alasan_penolakan: status === 'ditolak' ? r.alasan_penolakan : null,
    catatan_penghuni: r.catatan || '',
  };
};

// Penghuni hanya boleh melihat tagihan kamar yang ia huni: tagihan di hunian miliknya,
// atau tagihan kamar yang sama setelah ia masuk (kamar berdua: tagihan dipegang hunian jangkar).
const SYARAT_PENGHUNI = `EXISTS (
  SELECT 1 FROM hunian hp JOIN penghuni pp ON pp.penghuni_id = hp.penghuni_id
   WHERE pp.akun_id = $1 AND hp.kamar_id = h.kamar_id
     AND (hp.hunian_id = t.hunian_id OR (hp.status = 'aktif' AND t.jatuh_tempo >= hp.tanggal_masuk)))`;

// Ambil daftar tagihan sesuai role pengguna (pemilik melihat semua, penghuni hanya melihat tagihan kamarnya).
// Bukti (base64, bisa beberapa MB) hanya ikut untuk yang menunggu verifikasi, atau untuk semua jika sertakanBukti = true.
const ambilTagihan = async (db, { akunId, role, id = null, sertakanBukti = false }) => {
  const param = [akunId, id, sertakanBukti];
  const { rows } = await db.query(
    `SELECT t.tagihan_id, t.periode, to_char(t.jatuh_tempo, 'YYYY-MM-DD') AS jatuh_tempo, t.jumlah,
            t.jumlah_bulan, t.harga_per_bulan, t.potongan_per_bulan,
            t.status AS status_db, k.nomor_kamar, k.tipe AS tipe_kamar, k.ac,
            a.akun_id AS tenant_id, a.nama AS nama_penghuni,
            p.pembayaran_id, p.status AS status_pembayaran, p.catatan, p.alasan_penolakan,
            CASE WHEN $3::boolean OR p.status = 'menunggu_verifikasi' OR p.bukti_bayar LIKE 'sb:%' THEN p.bukti_bayar END AS bukti_bayar,
            (p.bukti_bayar IS NOT NULL) AS ada_bukti,
            p.created_at AS tanggal_unggah, p.diverifikasi_pada
       FROM tagihan t
       JOIN hunian h ON h.hunian_id = t.hunian_id
       JOIN kamar k ON k.kamar_id = h.kamar_id
       JOIN penghuni pg ON pg.penghuni_id = h.penghuni_id
       JOIN akun a ON a.akun_id = pg.akun_id
       LEFT JOIN LATERAL (SELECT * FROM pembayaran WHERE tagihan_id = t.tagihan_id
                           ORDER BY pembayaran_id DESC LIMIT 1) p ON true
      WHERE ($2::int IS NULL OR t.tagihan_id = $2::int)
        AND (${role === 'pemilik' ? '$1::int IS NOT NULL' : SYARAT_PENGHUNI})
      ORDER BY t.jatuh_tempo DESC, t.tagihan_id DESC`,
    param
  );
  return sertakanTautanBukti(rows.map(petakanTagihan));
};

module.exports = {
  cariRantaiTerakhir, hitungTagihanBaru, terbitkanTagihan,
  statusUI, petakanTagihan, ambilTagihan, AWALAN_BUKTI, sertakanTautanBukti,
  normalisasiTipe, cariTarif, potonganUntuk, durasiEfektif, hitungNominal, rupiah, DURASI_BAWAAN,
};

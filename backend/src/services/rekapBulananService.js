// Rekap keuangan per bulan dari buku kas. Fungsi murni (tanpa database) supaya mudah diuji.
// Dasar hitung: tanggal kas, yaitu tanggal pembayaran diterima (pemasukan) dan tanggal pengeluaran.
// Jadi paket bayar di muka (misalnya 6 bulan) tercatat di bulan uangnya masuk, bukan dibagi ke bulan sewa.

const NAMA_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const KATEGORI_PENGELUARAN = ['listrik_air', 'gaji_staff', 'perbaikan', 'kebersihan', 'lain_lain'];

// Geser periode "YYYY-MM" sebanyak n bulan (boleh negatif), mengembalikan string "YYYY-MM" baru.
const geserPeriode = (periode, n) => {
  const [y, m] = periode.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
};

// Ubah periode "YYYY-MM" menjadi label singkat berbahasa Indonesia (contoh: "Jan 2026").
const labelBulan = (periode) => {
  const [y, m] = periode.split('-').map(Number);
  return `${NAMA_SINGKAT[m - 1]} ${y}`;
};

// Persen perubahan ini dibanding lalu, satu angka desimal. null kalau bulan pembanding 0 (tidak bisa dibagi).
const persenPerubahan = (ini, lalu) => (lalu > 0 ? Math.round(((ini - lalu) / lalu) * 1000) / 10 : null);

// Buat objek baris rekap bulanan awal bernilai 0 untuk suatu periode beserta rincian per kategori pengeluaran.
const barisKosong = (periode) => ({
  periode,
  label: labelBulan(periode),
  pemasukan: 0,
  pengeluaran: 0,
  selisih: 0,
  per_kategori: Object.fromEntries(KATEGORI_PENGELUARAN.map((k) => [k, 0])),
});

// kas: [{ jenis_kas, kategori, nominal, tanggal_transaksi "YYYY-MM-DD" }]
// Hasil: jumlahBulan baris berurutan dari yang terlama sampai periodeIni (bulan tanpa transaksi tetap ada, bernilai 0).
// Transaksi bertanggal setelah periodeIni atau lebih lama dari jendela tidak ikut.
const rekapBulanan = (kas, periodeIni, jumlahBulan = 12) => {
  const baris = [];
  for (let i = jumlahBulan - 1; i >= 0; i--) baris.push(barisKosong(geserPeriode(periodeIni, -i)));
  const indeks = new Map(baris.map((b) => [b.periode, b]));
  for (const t of kas) {
    const b = indeks.get(String(t.tanggal_transaksi).slice(0, 7));
    if (!b) continue;
    if (t.jenis_kas === 'pemasukan') {
      b.pemasukan += t.nominal;
    } else {
      b.pengeluaran += t.nominal;
      b.per_kategori[KATEGORI_PENGELUARAN.includes(t.kategori) ? t.kategori : 'lain_lain'] += t.nominal;
    }
  }
  for (const b of baris) b.selisih = b.pemasukan - b.pengeluaran;
  return baris;
};

// Perbandingan bulan ini dengan bulan lalu untuk kartu ringkasan.
// Bulan ini masih berjalan, jadi membandingkannya dengan bulan lalu PENUH menyesatkan (tanggal 4 pasti "turun").
// Karena itu ada dua pembanding: bulan lalu penuh, dan bulan lalu sampai tanggal yang sama (sebanding).
const bandingkanBulan = (kas, hariIni) => {
  const periodeIni = hariIni.slice(0, 7);
  const hari = Number(hariIni.slice(8, 10));
  const [lalu, ini] = rekapBulanan(kas, periodeIni, 2);
  const [yl, ml] = lalu.periode.split('-').map(Number);
  const batasHari = Math.min(hari, new Date(Date.UTC(yl, ml, 0)).getUTCDate());
  const batas = `${lalu.periode}-${String(batasHari).padStart(2, '0')}`;
  let masukSebanding = 0;
  let keluarSebanding = 0;
  for (const t of kas) {
    const tgl = String(t.tanggal_transaksi).slice(0, 10);
    if (tgl.slice(0, 7) !== lalu.periode || tgl > batas) continue;
    if (t.jenis_kas === 'pemasukan') masukSebanding += t.nominal; else keluarSebanding += t.nominal;
  }
  // Ambil ringkasan field utama dari satu baris rekap bulanan untuk kartu perbandingan.
  const ringkas = (b) => ({ periode: b.periode, label: b.label, pemasukan: b.pemasukan, pengeluaran: b.pengeluaran, selisih: b.selisih });
  return {
    bulan_ini: ringkas(ini),
    bulan_lalu: ringkas(lalu),
    hari_ke: hari,
    bulan_lalu_sebanding: { sampai_tanggal: batas, pemasukan: masukSebanding, pengeluaran: keluarSebanding },
    perubahan: {
      pemasukan_persen: persenPerubahan(ini.pemasukan, lalu.pemasukan),
      pengeluaran_persen: persenPerubahan(ini.pengeluaran, lalu.pengeluaran),
    },
    perubahan_sebanding: {
      pemasukan_persen: persenPerubahan(ini.pemasukan, masukSebanding),
      pengeluaran_persen: persenPerubahan(ini.pengeluaran, keluarSebanding),
    },
  };
};

module.exports = { KATEGORI_PENGELUARAN, geserPeriode, labelBulan, persenPerubahan, rekapBulanan, bandingkanBulan };

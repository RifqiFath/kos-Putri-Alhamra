// Satu-satunya sumber hitungan "kamar kosong / tempat kosong" untuk seluruh aplikasi
// (Ringkasan Pemilik dan dropdown Tambah Penghuni), supaya angkanya selalu sama.
//
// Dasarnya hunian AKTIF (daftar `penghuni` dari GET /kamar), bukan kolom kamar.status,
// karena status itu bisa tertinggal dari kenyataan. Satu-satunya status yang dipakai
// adalah 'perbaikan' (kamar tidak boleh diisi).
//
// Tipe kamar di database berupa teks bebas: "NonAC", "NonAC Berdua", "AC Berdua", dst.
// Yang berarti kamar berdua hanyalah kata "berdua" di dalamnya (kapasitas 2); selain itu kapasitas 1.

export const kapasitasKamar = (tipe) => (/berdua/i.test(String(tipe || '')) ? 2 : 1);
export const adalahBerdua = (tipe) => kapasitasKamar(tipe) === 2;
export const adalahAC = (tipe) => /(^|\s)ac(\s|$)/i.test(String(tipe || ''));

// "NonAC Berdua" -> "Berdua", "AC Berdua" -> "Berdua · AC", "NonAC" -> "Sendiri"
export const labelTipeKamar = (tipe) => {
  const dasar = adalahBerdua(tipe) ? 'Berdua' : 'Sendiri';
  return adalahAC(tipe) ? `${dasar} · AC` : dasar;
};

// kategori:
//   'perbaikan'  kamar sedang diperbaiki, tidak bisa diisi
//   'kosong'     tidak ada penghuni aktif sama sekali
//   'sisa'       kamar berdua yang baru terisi 1 orang (masih ada tempat)
//   'penuh'      kapasitas terpenuhi
export const analisisKamar = (kamar) => {
  const kapasitas = kapasitasKamar(kamar.tipe);
  const penghuni = Array.isArray(kamar.penghuni) ? kamar.penghuni : [];
  const terisi = penghuni.length;
  const perbaikan = kamar.status === 'perbaikan';
  const sisa = perbaikan ? 0 : Math.max(kapasitas - terisi, 0);
  let kategori;
  if (perbaikan) kategori = 'perbaikan';
  else if (terisi === 0) kategori = 'kosong';
  else if (sisa > 0) kategori = 'sisa';
  else kategori = 'penuh';
  return { ...kamar, kapasitas, terisi, sisa, kategori, namaPenghuni: penghuni.map((p) => p.nama).filter(Boolean) };
};

export const hitungKetersediaan = (daftarKamar) => {
  const kamar = (daftarKamar || []).map(analisisKamar);
  const dapatDihuni = kamar.filter((k) => k.kategori !== 'perbaikan');
  const kamarKosong = kamar.filter((k) => k.kategori === 'kosong');
  const kamarSisa = kamar.filter((k) => k.kategori === 'sisa');
  const kamarTerisi = dapatDihuni.filter((k) => k.terisi > 0);
  return {
    kamar,
    totalKamar: kamar.length,
    kamarPerbaikan: kamar.length - dapatDihuni.length,
    kamarKosong,                       // sama sekali kosong
    kamarSisa,                         // berdua, baru 1 penghuni
    jumlahKamarKosong: kamarKosong.length,
    jumlahKamarTerisi: kamarTerisi.length,
    // tempat kosong di kamar berdua yang sudah ada 1 penghuni (kamar kosong total tidak dihitung di sini)
    jumlahTempatKosongBerdua: kamarSisa.reduce((a, k) => a + k.sisa, 0),
    persenOkupansi: dapatDihuni.length ? Math.round((kamarTerisi.length / dapatDihuni.length) * 100) : 0,
  };
};

// Untuk dropdown "Tambah Penghuni": dua kelompok, kamar kosong dulu lalu kamar berdua dengan sisa 1 tempat.
export const pilihanTambahPenghuni = (daftarKamar) => {
  const { kamarKosong, kamarSisa } = hitungKetersediaan(daftarKamar);
  const urut = (a, b) => String(a.nomor).localeCompare(String(b.nomor), 'id', { numeric: true });
  return { kosong: [...kamarKosong].sort(urut), berdua: [...kamarSisa].sort(urut) };
};

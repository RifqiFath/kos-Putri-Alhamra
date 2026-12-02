// OPSIONAL, untuk Fathin. Pengganti src/services/keuanganService.js yang memanggil backend,
// bukan localStorage. Nama fungsi dan bentuk hasilnya sama dengan versi lama, jadi halaman tidak perlu diubah.
// Cara pakai: simpan file lama sebagai cadangan, lalu salin isi file ini menjadi keuanganService.js.
//
// Catatan:
// - Bukti transfer pada daftar tagihan hanya ikut untuk tagihan berstatus menunggu_verifikasi.
//   Untuk tagihan lain gunakan ambilTagihanBerdasarkanId (detail) kalau fotonya perlu ditampilkan.
// - catatPengeluaranOperasional baru bisa dipakai setelah Paket 2 (modul pengeluaran) dipasang.
import api from './api';
import dataAwal from '../data/test_data_keuangan.json';

// Dipakai tampilan untuk label hitung mundur (logika sama dengan versi lama).
// Tanggal jatuh tempo mengikuti tanggal masuk penghuni, bukan selalu tanggal 1.
export const hitungStatusJatuhTempo = (tanggalJatuhTempo, statusBayar) => {
  if (statusBayar === 'lunas') {
    return { status_waktu: 'lunas', teks_pengingat: 'Sudah Lunas', badge_warna: 'hijau', hari_selisih: 0 };
  }
  const hariIni = new Date();
  hariIni.setHours(0, 0, 0, 0);
  const [y, m, d] = String(tanggalJatuhTempo).slice(0, 10).split('-').map(Number);
  const tglTempo = new Date(y, m - 1, d);
  const selisihHari = Math.round((tglTempo.getTime() - hariIni.getTime()) / 86400000);

  if (selisihHari < 0) {
    return { status_waktu: 'terlambat', teks_pengingat: `Terlambat ${Math.abs(selisihHari)} hari`, badge_warna: 'merah', hari_selisih: selisihHari };
  }
  if (selisihHari === 0) {
    return { status_waktu: 'hari_ini', teks_pengingat: 'Jatuh tempo HARI INI', badge_warna: 'kuning', hari_selisih: 0 };
  }
  return { status_waktu: 'akan_datang', teks_pengingat: `${selisihHari} hari menuju jatuh tempo`, badge_warna: 'biru', hari_selisih: selisihHari };
};

const tambahPengingat = (t) => ({ ...t, pengingat: hitungStatusJatuhTempo(t.jatuh_tempo, t.status) });

// Filter tenant_id tidak dipakai: backend menentukan penghuni dari token login.
export const ambilDaftarTagihan = async (filter = {}) => {
  const res = await api.get('/tagihan');
  let hasil = res.data;
  if (filter.status) {
    hasil =
      filter.status === 'terlambat'
        ? hasil.filter((t) => t.status !== 'lunas' && hitungStatusJatuhTempo(t.jatuh_tempo, t.status).status_waktu === 'terlambat')
        : hasil.filter((t) => t.status === filter.status.toLowerCase());
  }
  return hasil.map(tambahPengingat);
};

export const ambilTagihanBerdasarkanId = async (id) => {
  try {
    const res = await api.get(`/tagihan/${id}`);
    return tambahPengingat(res.data);
  } catch (err) {
    return null;
  }
};

export const unggahBuktiPembayaran = async (tagihanId, { bukti_transfer_url, catatan_penghuni = '' }) => {
  const res = await api.post(`/pembayaran/${tagihanId}/bukti`, { bukti_transfer_url, catatan_penghuni });
  return tambahPengingat(res.data);
};

export const verifikasiPembayaran = async (tagihanId, aksi, alasanPenolakan = '') => {
  const res = await api.patch(`/pembayaran/${tagihanId}/verifikasi`, {
    aksi: String(aksi).toUpperCase(),
    alasan_penolakan: alasanPenolakan,
  });
  return { sukses: true, tagihan: tambahPengingat(res.data.tagihan), transaksi: res.data.transaksi, pesan: res.pesan };
};

// Baru tersedia setelah Paket 2 (POST /keuangan/pengeluaran).
export const catatPengeluaranOperasional = async ({ kategori = 'lain_lain', nominal, keterangan, tanggal_transaksi }) => {
  const res = await api.post('/keuangan/pengeluaran', { kategori, nominal: Number(nominal), keterangan, tanggal_transaksi });
  return res.data;
};

export const ambilSemuaTransaksi = async (filter = {}) => {
  const res = await api.get('/keuangan/transaksi', { params: filter });
  return res.data;
};

export const ambilRingkasanLabaRugi = async () => {
  const res = await api.get('/keuangan/ringkasan');
  return res.data;
};

export const ambilRekeningPengelola = () => dataAwal.rekening_pengelola;

// Data kini ada di database, jadi tombol "reset" tidak lagi menghapus apa pun.
export const resetDataKeuanganKeAwal = () => ({ tagihan_sewa: [], transaksi_kas: [] });

export default {
  hitungStatusJatuhTempo,
  ambilDaftarTagihan,
  ambilTagihanBerdasarkanId,
  unggahBuktiPembayaran,
  verifikasiPembayaran,
  catatPengeluaranOperasional,
  ambilSemuaTransaksi,
  ambilRingkasanLabaRugi,
  ambilRekeningPengelola,
  resetDataKeuanganKeAwal,
};

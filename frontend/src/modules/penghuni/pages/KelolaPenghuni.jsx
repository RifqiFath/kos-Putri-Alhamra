import React, { useEffect, useState } from 'react';
import {
  UserPlus, Search, RefreshCw, KeyRound, LogOut, Copy, X, AlertCircle, Phone, Calendar, Home,
} from 'lucide-react';
import SkeletonLoader from '../../../shared/components/feedback/SkeletonLoader';
import { useToast } from '../../../shared/context/ToastContext';
import {
  ambilDaftarPenghuni, tambahPenghuni, hitungTarif, akhiriHunian, resetPasswordPenghuni,
} from '../services/penghuniService.js';
import { ambilDaftarKamar } from '../../kamar/services/kamarService';
import { pilihanTambahPenghuni, labelTipeKamar } from '../../kamar/utils/ketersediaanKamar';

const hariIni = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD (zona waktu lokal)
const formatTanggalSaja = (t) =>
  t ? new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

const rupiah = (n) => `Rp${Number(n).toLocaleString('id-ID')}`;
const SEMUA_PAKET = [1, 2, 3, 6];
const labelPaket = (n) => (n === 1 ? '1 bulan (bayar tiap bulan)' : `${n} bulan sekaligus (diskon)`);

const FORM_KOSONG = {
  nama: '', email: '', no_hp: '', kamar_id: '', tanggal_masuk: hariIni(), durasi_bayar_bulan: 1,
  asal_instansi: '', alamat_asal: '', kontak_darurat_nama: '', kontak_darurat_hp: '',
};

// Sama dengan aturan Joi di backend: opsional '+', lalu 8–15 angka
const POLA_HP = /^\+?\d{8,15}$/;

const kelasInput =
  'w-full px-3 py-2.5 rounded-xl border border-garis bg-latar/60 text-sm text-cokelat-tua focus:outline-none focus:border-marun focus:ring-2 focus:ring-marun/15';

// Kerangka modal sederhana
const Modal = ({ judul, onTutup, children }) => (
  <div
    role="dialog"
    aria-modal="true"
    className="fixed inset-0 z-50 bg-black/50 flex items-start sm:items-center justify-center p-4 overflow-y-auto backdrop-blur-sm"
    onClick={onTutup}
  >
    <div
      className="w-full max-w-lg my-8 bg-permukaan rounded-2xl border border-garis shadow-2xl p-6 space-y-5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-lg font-bold text-marun">{judul}</h3>
        <button
          type="button"
          onClick={onTutup}
          className="p-1.5 rounded-lg text-cokelat-tua/60 hover:text-marun hover:bg-latar cursor-pointer"
          aria-label="Tutup"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const KelolaPenghuni = () => {
  const { tampilkanToast } = useToast();

  const [tab, setTab] = useState('aktif'); // 'aktif' | 'keluar'
  const [daftar, setDaftar] = useState([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [pesanGalat, setPesanGalat] = useState('');
  const [kataKunci, setKataKunci] = useState('');

  // Modal
  const [modalTambah, setModalTambah] = useState(false);
  const [form, setForm] = useState(FORM_KOSONG);
  const [pilihanKamar, setPilihanKamar] = useState({ kosong: [], berdua: [] });
  const [penghuniKeluar, setPenghuniKeluar] = useState(null);
  const [tanggalKeluar, setTanggalKeluar] = useState(hariIni());
  const [penghuniReset, setPenghuniReset] = useState(null);
  const [kredensial, setKredensial] = useState(null); // { judul, nama, email, password }
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false);
  const [estimasi, setEstimasi] = useState(null); // hasil GET /tarif/hitung untuk form tambah
  const [paketTersedia, setPaketTersedia] = useState(SEMUA_PAKET);

  const muatData = async (status = tab) => {
    setSedangMemuat(true);
    setPesanGalat('');
    try {
      setDaftar(await ambilDaftarPenghuni(status));
    } catch (galat) {
      setPesanGalat(galat.message || 'Gagal memuat data penghuni.');
    } finally {
      setSedangMemuat(false);
    }
  };

  useEffect(() => {
    muatData(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const daftarTampil = daftar.filter((p) => {
    if (!kataKunci.trim()) return true;
    const k = kataKunci.toLowerCase();
    return [p.nama, p.email, p.nomor_kamar, p.no_hp].some((v) => String(v ?? '').toLowerCase().includes(k));
  });

  // ---------- Tambah penghuni
  const bukaModalTambah = async () => {
    setForm({ ...FORM_KOSONG, tanggal_masuk: hariIni() });
    setModalTambah(true);
    try {
      setPilihanKamar(pilihanTambahPenghuni(await ambilDaftarKamar()));
    } catch (galat) {
      tampilkanToast(galat.message || 'Gagal memuat daftar kamar.', 'galat');
    }
  };

  const ubahForm = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  // Nomor HP: hanya angka, boleh diawali "+" (huruf/spasi/simbol lain dibuang saat diketik)
  const ubahHp = (e) => {
    const bersih = e.target.value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
    setForm((f) => ({ ...f, [e.target.name]: bersih }));
  };

  // Kamar berdua yang sudah ada penghuninya: harga dan paket mengikuti penghuni pertama (pemegang tagihan)
  const kamarSudahTerisi = pilihanKamar.berdua.some((k) => String(k.id) === String(form.kamar_id));

  // Hitung ulang estimasi harga saat kamar, tanggal masuk, atau paket berubah
  useEffect(() => {
    if (!modalTambah || !form.kamar_id || !form.tanggal_masuk || kamarSudahTerisi) {
      setEstimasi(null);
      setPaketTersedia(SEMUA_PAKET);
      return undefined;
    }
    let batal = false;
    hitungTarif({
      kamar_id: Number(form.kamar_id),
      tanggal_masuk: form.tanggal_masuk,
      durasi_bulan: Number(form.durasi_bayar_bulan) || 1,
    })
      .then((hasil) => {
        if (batal) return;
        setEstimasi(hasil);
        setPaketTersedia(hasil.durasi_diizinkan?.length ? hasil.durasi_diizinkan : SEMUA_PAKET);
        // Paket yang dipilih tidak tersedia untuk kamar ini -> backend memakai paket terdekat, ikuti pilihannya
        if (hasil.durasi_bulan !== Number(form.durasi_bayar_bulan)) {
          setForm((f) => ({ ...f, durasi_bayar_bulan: hasil.durasi_bulan }));
        }
      })
      .catch(() => {
        if (!batal) setEstimasi(null);
      });
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalTambah, form.kamar_id, form.tanggal_masuk, form.durasi_bayar_bulan, kamarSudahTerisi]);

  const simpanPenghuni = async (e) => {
    e.preventDefault();
    if (!form.nama.trim() || !form.email.trim() || !form.kamar_id) {
      tampilkanToast('Nama, email, dan kamar wajib diisi.', 'galat');
      return;
    }
    const nomorTidakValid = [['No. HP', form.no_hp], ['HP kontak darurat', form.kontak_darurat_hp]]
      .find(([, v]) => v && !POLA_HP.test(v));
    if (nomorTidakValid) {
      tampilkanToast(`${nomorTidakValid[0]} harus berisi 8–15 angka, contoh 081234567890.`, 'galat');
      return;
    }
    setSedangMenyimpan(true);
    try {
      const { data, pesan } = await tambahPenghuni({
        ...form,
        kamar_id: Number(form.kamar_id),
        durasi_bayar_bulan: kamarSudahTerisi ? 1 : Number(form.durasi_bayar_bulan) || 1,
      });
      tampilkanToast(pesan, 'sukses');
      setModalTambah(false);
      setKredensial({
        judul: 'Akun penghuni dibuat',
        nama: form.nama,
        email: data.email,
        password: data.password_sementara,
      });
      if (tab === 'aktif') muatData('aktif');
      else setTab('aktif');
    } catch (galat) {
      tampilkanToast(galat.message || 'Gagal menambahkan penghuni.', 'galat');
    } finally {
      setSedangMenyimpan(false);
    }
  };

  // ---------- Akhiri hunian
  const simpanKeluar = async () => {
    setSedangMenyimpan(true);
    try {
      const { data, pesan } = await akhiriHunian(penghuniKeluar.penghuni_id, tanggalKeluar);
      tampilkanToast(pesan, 'sukses');
      if (data?.tagihan_belum_lunas > 0) {
        tampilkanToast(
          `Perhatian: masih ada ${data.tagihan_belum_lunas} tagihan belum lunas atas nama ${penghuniKeluar.nama}.`,
          'galat',
          8000
        );
      }
      setPenghuniKeluar(null);
      muatData();
    } catch (galat) {
      tampilkanToast(galat.message || 'Gagal mengakhiri hunian.', 'galat');
    } finally {
      setSedangMenyimpan(false);
    }
  };

  // ---------- Reset password
  const simpanReset = async () => {
    setSedangMenyimpan(true);
    try {
      const { data, pesan } = await resetPasswordPenghuni(penghuniReset.penghuni_id);
      tampilkanToast(pesan, 'sukses');
      setKredensial({
        judul: 'Password berhasil direset',
        nama: penghuniReset.nama,
        email: data.email,
        password: data.password_sementara,
      });
      setPenghuniReset(null);
    } catch (galat) {
      tampilkanToast(galat.message || 'Gagal mereset password.', 'galat');
    } finally {
      setSedangMenyimpan(false);
    }
  };

  const salinKredensial = async () => {
    const teks = `Akun Portal Kos Putri Alhamra\nEmail: ${kredensial.email}\nPassword sementara: ${kredensial.password}\nSilakan ganti password setelah login.`;
    try {
      await navigator.clipboard.writeText(teks);
      tampilkanToast('Info akun disalin. Kirimkan ke penghuni lewat WhatsApp.', 'sukses');
    } catch {
      tampilkanToast('Gagal menyalin, salin manual saja.', 'galat');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="space-y-5 pb-6 border-b border-garis">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">Kelola Penghuni</h1>
            <p className="text-sm text-cokelat-tua/75">
              Tambah penghuni baru, catat penghuni keluar, dan reset password akun penghuni.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => muatData()}
              className="p-2.5 rounded-xl border border-garis bg-permukaan text-cokelat-tua hover:text-marun hover:border-marun cursor-pointer"
              aria-label="Muat ulang"
            >
              <RefreshCw className={`w-4 h-4 ${sedangMemuat ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={bukaModalTambah}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marun text-permukaan text-xs font-bold hover:bg-marun/90 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-kuning-mas" /> Tambah Penghuni
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex items-center gap-2">
            {[
              { id: 'aktif', label: 'Penghuni Aktif' },
              { id: 'keluar', label: 'Sudah Keluar' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  tab === t.id
                    ? 'bg-marun text-permukaan'
                    : 'bg-permukaan border border-garis text-cokelat-tua/75 hover:bg-latar'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative md:ml-auto md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cokelat-tua/45" />
            <input
              type="search"
              value={kataKunci}
              onChange={(e) => setKataKunci(e.target.value)}
              placeholder="Cari nama, email, atau kamar"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-garis bg-permukaan text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun/30"
            />
          </div>
        </div>
      </header>

      {/* Daftar */}
      {sedangMemuat ? (
        <div className="space-y-3">
          <SkeletonLoader varian="kartu" />
          <SkeletonLoader varian="kartu" />
        </div>
      ) : pesanGalat ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm text-red-800">{pesanGalat}</p>
        </div>
      ) : daftarTampil.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-garis bg-permukaan p-12 text-center text-sm text-cokelat-tua/65">
          {tab === 'aktif' ? 'Belum ada penghuni aktif.' : 'Belum ada penghuni yang keluar.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {daftarTampil.map((p) => (
            <div
              key={p.penghuni_id}
              className="bg-permukaan border border-garis rounded-2xl px-4 sm:px-5 py-4 flex flex-col md:flex-row md:items-center gap-3"
            >
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-marun">{p.nama}</span>
                  {p.nomor_kamar && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cokelat-tua bg-latar border border-garis rounded-md px-2 py-0.5">
                      <Home className="w-3 h-3" /> Kamar {p.nomor_kamar}
                    </span>
                  )}
                  {!p.is_active && (
                    <span className="text-[11px] font-bold text-cokelat-tua/60 bg-latar border border-garis rounded-md px-2 py-0.5">
                      Akun nonaktif
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-cokelat-tua/70">
                  <span>{p.email}</span>
                  {p.no_hp && (
                    <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {p.no_hp}</span>
                  )}
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Masuk {formatTanggalSaja(p.tanggal_masuk)}
                    {p.tanggal_keluar && ` · Keluar ${formatTanggalSaja(p.tanggal_keluar)}`}
                  </span>
                </div>
              </div>

              {tab === 'aktif' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPenghuniReset(p)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:border-marun hover:text-marun cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Reset Password
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPenghuniKeluar(p); setTanggalKeluar(hariIni()); }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Akhiri Hunian
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah Penghuni */}
      {modalTambah && (
        <Modal judul="Tambah Penghuni Baru" onTutup={() => setModalTambah(false)}>
          <form onSubmit={simpanPenghuni} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-semibold text-cokelat-tua">Nama lengkap *</span>
                <input name="nama" value={form.nama} onChange={ubahForm} className={kelasInput} maxLength={100} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">Email (untuk login) *</span>
                <input name="email" type="email" value={form.email} onChange={ubahForm} className={kelasInput} maxLength={50} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">No. HP / WhatsApp</span>
                <input name="no_hp" type="tel" inputMode="tel" placeholder="081234567890" value={form.no_hp} onChange={ubahHp} className={kelasInput} maxLength={16} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">Kamar *</span>
                <select name="kamar_id" value={form.kamar_id} onChange={ubahForm} className={kelasInput}>
                  <option value="">
                    {pilihanKamar.kosong.length + pilihanKamar.berdua.length ? 'Pilih kamar' : 'Tidak ada kamar tersedia'}
                  </option>
                  {pilihanKamar.kosong.length > 0 && (
                    <optgroup label="Kamar kosong">
                      {pilihanKamar.kosong.map((k) => (
                        <option key={k.id} value={k.id}>
                          Kamar {k.nomor} ({labelTipeKamar(k.tipe)})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {pilihanKamar.berdua.length > 0 && (
                    <optgroup label="Kamar berdua (sisa 1 tempat)">
                      {pilihanKamar.berdua.map((k) => (
                        <option key={k.id} value={k.id}>
                          Kamar {k.nomor} ({labelTipeKamar(k.tipe)}) - sudah ada {k.namaPenghuni[0] || '1 penghuni'}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">Tanggal masuk *</span>
                <input name="tanggal_masuk" type="date" value={form.tanggal_masuk} onChange={ubahForm} className={kelasInput} />
              </label>
              {form.kamar_id && (
                <div className="space-y-1 sm:col-span-2">
                  {kamarSudahTerisi ? (
                    <p className="text-[11px] text-cokelat-tua/70 rounded-xl border border-garis bg-latar/60 px-3 py-2">
                      Kamar ini sudah ada penghuninya. Harga dan paket bayar mengikuti penghuni pertama (pemegang tagihan).
                    </p>
                  ) : (
                    <>
                      <label className="space-y-1 block">
                        <span className="text-xs font-semibold text-cokelat-tua">Paket bayar</span>
                        <select name="durasi_bayar_bulan" value={form.durasi_bayar_bulan} onChange={ubahForm} className={kelasInput}>
                          {SEMUA_PAKET.filter((n) => paketTersedia.includes(n)).map((n) => (
                            <option key={n} value={n}>{labelPaket(n)}</option>
                          ))}
                        </select>
                      </label>
                      {estimasi && (
                        <div className="rounded-xl border border-garis bg-latar/60 px-3 py-2 text-[11px] text-cokelat-tua space-y-0.5">
                          <p>
                            Harga sewa {rupiah(estimasi.harga_per_bulan)}/bulan
                            {estimasi.potongan_per_bulan > 0 && ` - potongan ${rupiah(estimasi.potongan_per_bulan)}/bulan = ${rupiah(estimasi.harga_per_bulan_setelah_diskon)}/bulan`}
                          </p>
                          <p className="font-semibold">
                            Tagihan pertama {rupiah(estimasi.jumlah_per_tagihan)}
                            {estimasi.durasi_bulan > 1 && ` untuk ${estimasi.durasi_bulan} bulan`}
                            {estimasi.jadwal?.[0]?.jatuh_tempo && `, jatuh tempo ${formatTanggalSaja(estimasi.jadwal[0].jatuh_tempo)}`}
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">Asal kampus / instansi</span>
                <input name="asal_instansi" value={form.asal_instansi} onChange={ubahForm} className={kelasInput} maxLength={100} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">Alamat asal</span>
                <input name="alamat_asal" value={form.alamat_asal} onChange={ubahForm} className={kelasInput} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">Nama kontak darurat</span>
                <input name="kontak_darurat_nama" value={form.kontak_darurat_nama} onChange={ubahForm} className={kelasInput} maxLength={100} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-cokelat-tua">HP kontak darurat</span>
                <input name="kontak_darurat_hp" type="tel" inputMode="tel" placeholder="081234567890" value={form.kontak_darurat_hp} onChange={ubahHp} className={kelasInput} maxLength={16} />
              </label>
            </div>
            <p className="text-[11px] text-cokelat-tua/60">
              Password sementara dibuat otomatis dan ditampilkan sekali setelah disimpan.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalTambah(false)} className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={sedangMenyimpan} className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold hover:bg-marun/90 disabled:opacity-60 cursor-pointer">
                {sedangMenyimpan ? 'Menyimpan...' : 'Simpan Penghuni'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Akhiri Hunian */}
      {penghuniKeluar && (
        <Modal judul="Akhiri Hunian" onTutup={() => setPenghuniKeluar(null)}>
          <div className="space-y-4 text-sm text-cokelat-tua/85">
            <p>
              <span className="font-bold text-cokelat-tua">{penghuniKeluar.nama}</span> akan dicatat keluar dari
              Kamar {penghuniKeluar.nomor_kamar}. Akunnya dinonaktifkan sehingga tidak bisa login lagi.
              Riwayat laporan dan pembayarannya tetap tersimpan.
            </p>
            {penghuniKeluar.tagihan_belum_lunas > 0 && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                Masih ada {penghuniKeluar.tagihan_belum_lunas} tagihan belum lunas.
              </p>
            )}
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-cokelat-tua">Tanggal keluar</span>
              <input type="date" value={tanggalKeluar} onChange={(e) => setTanggalKeluar(e.target.value)} className={kelasInput} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPenghuniKeluar(null)} className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer">
                Batal
              </button>
              <button type="button" onClick={simpanKeluar} disabled={sedangMenyimpan} className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-60 cursor-pointer">
                {sedangMenyimpan ? 'Memproses...' : 'Ya, Akhiri Hunian'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Konfirmasi Reset Password */}
      {penghuniReset && (
        <Modal judul="Reset Password" onTutup={() => setPenghuniReset(null)}>
          <div className="space-y-4 text-sm text-cokelat-tua/85">
            <p>
              Buat password sementara baru untuk <span className="font-bold text-cokelat-tua">{penghuniReset.nama}</span>?
              Password lama tidak bisa dipakai lagi.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPenghuniReset(null)} className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:bg-latar cursor-pointer">
                Batal
              </button>
              <button type="button" onClick={simpanReset} disabled={sedangMenyimpan} className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold hover:bg-marun/90 disabled:opacity-60 cursor-pointer">
                {sedangMenyimpan ? 'Memproses...' : 'Ya, Reset'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Info Akun (password sementara) */}
      {kredensial && (
        <Modal judul={kredensial.judul} onTutup={() => setKredensial(null)}>
          <div className="space-y-4 text-sm">
            <p className="text-cokelat-tua/85">
              Berikan info ini ke <span className="font-bold text-cokelat-tua">{kredensial.nama}</span>.
              Password hanya ditampilkan <span className="font-bold">sekali ini</span>.
            </p>
            <div className="rounded-xl bg-latar border border-garis p-4 space-y-2 font-mono text-sm">
              <p><span className="text-cokelat-tua/60">Email:</span> {kredensial.email}</p>
              <p><span className="text-cokelat-tua/60">Password:</span> <span className="font-bold text-marun">{kredensial.password}</span></p>
            </div>
            <p className="text-[11px] text-cokelat-tua/60">
              Minta penghuni mengganti password lewat menu Ganti Password setelah login pertama.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={salinKredensial} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:border-marun hover:text-marun cursor-pointer">
                <Copy className="w-3.5 h-3.5" /> Salin
              </button>
              <button type="button" onClick={() => setKredensial(null)} className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold hover:bg-marun/90 cursor-pointer">
                Selesai
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default KelolaPenghuni;

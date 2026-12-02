import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, CreditCard, FileText, Info, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ambilJumlahBelumDibaca,
  ambilNotifikasi,
  tandaiDibaca,
  tandaiSemuaDibaca,
} from '../../services/notifikasiService';
import '../../styles/komponenBaru.css';

const JEDA_SEGARKAN_MS = 60000;
const BATAS_DAFTAR = 10;

// Halaman tujuan saat notifikasi diklik, menurut role frontend (owner/staff/tenant) dan tipe notifikasi.
// null = tidak ada halaman khusus, notifikasi hanya ditandai sudah dibaca.
const TUJUAN = {
  tagihan: { owner: '/pemilik/verifikasi', tenant: '/penghuni/tagihan', staff: null },
  laporan: { owner: '/pemilik/perbaikan', tenant: '/penghuni', staff: '/penjaga/perbaikan' },
  pekerjaan: { owner: '/pemilik/perbaikan', tenant: null, staff: '/penjaga/perbaikan' },
  umum: { owner: null, tenant: null, staff: null },
};

export const tujuanNotifikasi = (role, tipe) => (TUJUAN[tipe] ? TUJUAN[tipe][role] || null : null);

const IKON_TIPE = {
  tagihan: CreditCard,
  laporan: FileText,
  pekerjaan: Wrench,
  umum: Info,
};

// "baru saja", "5 menit lalu", "3 jam lalu", "kemarin", atau tanggal
export const waktuRelatif = (nilai, sekarang = Date.now()) => {
  const waktu = new Date(nilai).getTime();
  if (Number.isNaN(waktu)) return '';
  const selisihDetik = Math.floor((sekarang - waktu) / 1000);
  if (selisihDetik < 60) return 'baru saja'; // termasuk waktu server yang sedikit lebih cepat dari peramban
  const menit = Math.floor(selisihDetik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari === 1) return 'kemarin';
  if (hari < 7) return `${hari} hari lalu`;
  return new Date(waktu).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * Lonceng notifikasi untuk semua peran. `mode`: 'desktop' (dropdown di bawah lonceng)
 * atau 'mobile' (dropdown selebar layar di bawah header).
 */
export const NotifikasiBell = ({ mode = 'desktop' }) => {
  const { pengguna } = useAuth();
  const { tampilkanToast } = useToast();
  const navigate = useNavigate();

  const [terbuka, setTerbuka] = useState(false);
  const [daftar, setDaftar] = useState([]);
  const [jumlah, setJumlah] = useState(0);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState('');
  const [sedangBacaSemua, setSedangBacaSemua] = useState(false);

  const wadahRef = useRef(null);
  const tombolRef = useRef(null);
  const muatKe = useRef(0); // penanda permintaan daftar terbaru (jawaban lama diabaikan)
  const versiLokal = useRef(0); // naik setiap kali pengguna mengubah status baca, supaya hasil polling lama tidak menimpa

  const akunId = pengguna?.akun_id;

  const segarkanJumlah = useCallback(async () => {
    const versiAwal = versiLokal.current;
    try {
      const nilai = await ambilJumlahBelumDibaca();
      if (versiAwal === versiLokal.current) setJumlah(nilai);
    } catch {
      // Sengaja diam: backend mati sebentar tidak boleh membanjiri layar dengan pesan galat
    }
  }, []);

  const muatDaftar = useCallback(async () => {
    const id = ++muatKe.current;
    setMemuat(true);
    setGalat('');
    const versiAwal = versiLokal.current;
    try {
      const data = await ambilNotifikasi(BATAS_DAFTAR);
      if (id !== muatKe.current) return;
      if (versiAwal === versiLokal.current) {
        setDaftar(data);
      } else {
        // Pengguna mengubah status baca saat daftar dimuat: ambil ulang supaya tampilan tidak basi
        const terbaru = await ambilNotifikasi(BATAS_DAFTAR);
        if (id === muatKe.current) setDaftar(terbaru);
      }
    } catch {
      if (id === muatKe.current) setGalat('Notifikasi belum bisa dimuat. Coba lagi sebentar lagi.');
    } finally {
      if (id === muatKe.current) setMemuat(false);
    }
  }, []);

  // Angka lencana: saat login, tiap 60 detik (hanya kalau tab terlihat), dan saat tab aktif lagi
  useEffect(() => {
    if (!akunId) return undefined;
    segarkanJumlah();
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') segarkanJumlah();
    };
    const timer = setInterval(saatTerlihat, JEDA_SEGARKAN_MS);
    document.addEventListener('visibilitychange', saatTerlihat);
    window.addEventListener('focus', saatTerlihat);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', saatTerlihat);
      window.removeEventListener('focus', saatTerlihat);
    };
  }, [akunId, segarkanJumlah]);

  // Tutup dengan klik di luar atau tombol Esc
  useEffect(() => {
    if (!terbuka) return undefined;
    const klikLuar = (e) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target)) setTerbuka(false);
    };
    const tombolEsc = (e) => {
      if (e.key === 'Escape') {
        setTerbuka(false);
        tombolRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', klikLuar);
    document.addEventListener('keydown', tombolEsc);
    return () => {
      document.removeEventListener('mousedown', klikLuar);
      document.removeEventListener('keydown', tombolEsc);
    };
  }, [terbuka]);

  const alihBuka = () => {
    const akanBuka = !terbuka;
    setTerbuka(akanBuka);
    if (akanBuka) {
      muatDaftar();
      segarkanJumlah();
    }
  };

  const bukaNotifikasi = (notif) => {
    setTerbuka(false);
    if (!notif.is_read) {
      versiLokal.current += 1;
      setDaftar((lama) => lama.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
      setJumlah((j) => Math.max(0, j - 1));
      tandaiDibaca(notif.id).catch(() => {
        versiLokal.current += 1;
        setDaftar((lama) => lama.map((n) => (n.id === notif.id ? { ...n, is_read: false } : n)));
        setJumlah((j) => j + 1);
        tampilkanToast('Notifikasi belum berhasil ditandai sebagai dibaca.', 'peringatan');
      });
    }
    const tujuan = tujuanNotifikasi(pengguna?.role, notif.tipe);
    if (tujuan) navigate(tujuan);
  };

  const bacaSemua = async () => {
    if (jumlah === 0 || sedangBacaSemua) return;
    setSedangBacaSemua(true);
    try {
      await tandaiSemuaDibaca();
      versiLokal.current += 1;
      setDaftar((lama) => lama.map((n) => ({ ...n, is_read: true })));
      setJumlah(0);
    } catch (err) {
      tampilkanToast(err.message || 'Belum berhasil menandai semua notifikasi.', 'galat');
    } finally {
      setSedangBacaSemua(false);
    }
  };

  if (!pengguna) return null;

  const teksLencana = jumlah > 9 ? '9+' : String(jumlah);
  const kelasPanel =
    mode === 'mobile'
      ? 'fixed left-3 right-3 top-[4.5rem]'
      : 'absolute right-0 top-full mt-2 w-[24rem] max-w-[calc(100vw-2rem)]';

  return (
    <div ref={wadahRef} className="relative">
      <button
        ref={tombolRef}
        type="button"
        onClick={alihBuka}
        aria-label={jumlah > 0 ? `Notifikasi, ${jumlah} belum dibaca` : 'Notifikasi'}
        aria-haspopup="dialog"
        aria-expanded={terbuka}
        className="relative w-11 h-11 rounded-xl flex items-center justify-center text-marun bg-permukaan border border-garis hover:bg-latar active:scale-95 transition cursor-pointer"
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {jumlah > 0 && (
          <span
            data-testid="lencana-notifikasi"
            className="absolute -top-1.5 -right-1.5 min-w-[1.25rem] h-5 px-1 rounded-full bg-terakota text-permukaan text-[11px] font-bold leading-5 text-center border-2 border-latar"
          >
            {teksLencana}
          </span>
        )}
      </button>

      {terbuka && (
        <div
          role="dialog"
          aria-label="Daftar notifikasi"
          className={`${kelasPanel} alhamra-muncul z-50 bg-permukaan rounded-2xl border border-garis shadow-2xl overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-garis">
            <div>
              <h2 className="text-sm font-bold text-marun">Notifikasi</h2>
              <p className="text-[11px] text-cokelat-tua/60">
                {jumlah > 0 ? `${jumlah} belum dibaca` : 'Semua sudah dibaca'}
              </p>
            </div>
            <button
              type="button"
              onClick={bacaSemua}
              disabled={jumlah === 0 || sedangBacaSemua}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-marun px-2.5 py-1.5 rounded-lg hover:bg-latar disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              Tandai semua dibaca
            </button>
          </div>

          <div className="max-h-[min(26rem,60vh)] overflow-y-auto">
            {memuat && daftar.length === 0 && (
              <ul aria-label="Memuat notifikasi" className="p-3 space-y-2">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="h-14 rounded-xl bg-latar animate-pulse" />
                ))}
              </ul>
            )}

            {!memuat && galat && (
              <div className="p-5 text-center text-sm text-cokelat-tua/75">
                <p>{galat}</p>
                <button type="button" onClick={muatDaftar} className="mt-3 tombol-garis !py-2 !px-4 text-xs">
                  Coba lagi
                </button>
              </div>
            )}

            {!memuat && !galat && daftar.length === 0 && (
              <div className="p-8 text-center">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-kuning-mas/20 text-marun flex items-center justify-center">
                  <Bell className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-cokelat-tua">Belum ada notifikasi</p>
                <p className="mt-1 text-xs text-cokelat-tua/60">Kabar terbaru untuk kamu akan muncul di sini.</p>
              </div>
            )}

            {!galat && daftar.length > 0 && (
              <ul className="divide-y divide-garis">
                {daftar.map((notif) => {
                  const Ikon = IKON_TIPE[notif.tipe] || Info;
                  const tujuan = tujuanNotifikasi(pengguna?.role, notif.tipe);
                  return (
                    <li key={notif.id}>
                      <button
                        type="button"
                        onClick={() => bukaNotifikasi(notif)}
                        data-belum-dibaca={!notif.is_read}
                        className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-latar transition-colors cursor-pointer ${
                          notif.is_read ? '' : 'bg-kuning-mas/10'
                        }`}
                      >
                        <span
                          className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ${
                            notif.is_read ? 'bg-latar text-cokelat-tua/55' : 'bg-marun text-kuning-mas'
                          }`}
                        >
                          <Ikon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span
                              className={`text-[13px] leading-snug ${
                                notif.is_read ? 'font-medium text-cokelat-tua/80' : 'font-bold text-cokelat-tua'
                              }`}
                            >
                              {notif.judul}
                            </span>
                            {!notif.is_read && (
                              <span className="mt-1 shrink-0 w-2 h-2 rounded-full bg-terakota" aria-label="Belum dibaca" />
                            )}
                          </span>
                          {notif.pesan && (
                            <span className="mt-0.5 block text-xs text-cokelat-tua/70 leading-relaxed break-words line-clamp-3">
                              {notif.pesan}
                            </span>
                          )}
                          <span className="mt-1 flex items-center gap-2 text-[11px] text-cokelat-tua/50">
                            {waktuRelatif(notif.created_at)}
                            {tujuan && <span className="text-marun/70 font-semibold">Buka halaman</span>}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotifikasiBell;

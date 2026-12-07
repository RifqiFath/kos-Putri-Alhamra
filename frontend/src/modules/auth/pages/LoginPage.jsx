import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ArrowLeft, Mail, Lock, Eye, EyeOff, LogIn, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../../../shared/context/ToastContext';
import logoAlhamra from '../../../shared/assets/logos/logo-alhamra.png';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [kataSandi, setKataSandi] = useState('');
  const [tampilkanSandi, setTampilkanSandi] = useState(false);
  const [pesanGalat, setPesanGalat] = useState('');
  const [sedangMemproses, setSedangMemproses] = useState(false);

  const { login } = useAuth();
  const { tampilkanToast } = useToast();
  const navigate = useNavigate();
  const lokasi = useLocation();

  const ruteAsal = lokasi.state?.dari?.pathname;

  const DASBOR_PERAN = {
    owner: '/pemilik', staff: '/penjaga', tenant: '/penghuni', cleaner: '/kebersihan',
  };

  const arahkanSesuaiPeran = (peran) => {
    const dasbor = DASBOR_PERAN[peran] || '/';
    // Kembali ke halaman asal HANYA kalau halaman itu milik peran yang baru login.
    // (Contoh: sesi penghuni habis di /penghuni, lalu yang login pemilik -> ke /pemilik, bukan /penghuni)
    const ruteAsalMilikPeran = ruteAsal && (ruteAsal === dasbor || ruteAsal.startsWith(`${dasbor}/`));
    navigate(ruteAsalMilikPeran ? ruteAsal : dasbor, { replace: true });
  };

  const tanganiSubmit = async (event) => {
    event.preventDefault();
    setPesanGalat('');

    if (!email.trim() || !kataSandi) {
      setPesanGalat('Email dan kata sandi wajib diisi.');
      return;
    }

    setSedangMemproses(true);
    const hasil = await login(email.trim(), kataSandi);
    setSedangMemproses(false);

    if (hasil.sukses) {
      tampilkanToast(`Selamat datang, ${hasil.data.nama_lengkap}`, 'sukses');
      arahkanSesuaiPeran(hasil.data.role);
    } else {
      setPesanGalat(hasil.pesan || 'Gagal masuk. Periksa kembali email dan kata sandi.');
    }
  };

  return (
    <div className="min-h-screen bg-latar flex items-center justify-center px-6 py-8">
      <div className="w-full max-w-lg space-y-6">
        {/* Tombol Kembali */}
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-cokelat-tua/75 hover:text-marun transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        {/* Kartu Login */}
        <div className="rounded-3xl bg-permukaan border border-garis shadow-xl shadow-marun/8 p-8 sm:p-10 space-y-8">
          {/* Header Logo */}
          <div className="flex flex-col items-center text-center space-y-4">
            <img
              src={logoAlhamra}
              alt="Kos Putri Alhamra"
              className="h-24 w-auto object-contain"
            />
            <div className="space-y-1">
              <h1 className="text-2xl font-black tracking-tight text-marun">
                Portal Operasional Kos
              </h1>
              <p className="text-sm text-cokelat-tua/75">
                Masuk dengan email dan kata sandi akun anda
              </p>
            </div>
          </div>

          {/* Form Login */}
          <form onSubmit={tanganiSubmit} className="space-y-5" noValidate>
            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm font-semibold text-cokelat-tua">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cokelat-tua/50" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={sedangMemproses}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-garis bg-latar/60 text-sm text-cokelat-tua placeholder:text-cokelat-tua/40 focus:outline-none focus:border-marun focus:ring-2 focus:ring-marun/15 transition disabled:opacity-60"
                />
              </div>
            </div>

            {/* Kata Sandi */}
            <div className="space-y-1.5">
              <label htmlFor="kata-sandi" className="block text-sm font-semibold text-cokelat-tua">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cokelat-tua/50" />
                <input
                  id="kata-sandi"
                  type={tampilkanSandi ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={kataSandi}
                  onChange={(e) => setKataSandi(e.target.value)}
                  disabled={sedangMemproses}
                  className="w-full pl-10 pr-11 py-3 rounded-xl border border-garis bg-latar/60 text-sm text-cokelat-tua placeholder:text-cokelat-tua/40 focus:outline-none focus:border-marun focus:ring-2 focus:ring-marun/15 transition disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setTampilkanSandi((v) => !v)}
                  aria-label={tampilkanSandi ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-cokelat-tua/50 hover:text-marun transition-colors cursor-pointer"
                >
                  {tampilkanSandi ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Pesan galat */}
            {pesanGalat && (
              <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                {pesanGalat}
              </p>
            )}

            {/* Tombol Masuk */}
            <button
              type="submit"
              disabled={sedangMemproses}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-marun text-permukaan text-sm font-bold hover:bg-marun/90 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {sedangMemproses ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Masuk</span>
                </>
              )}
            </button>
          </form>

          <p className="text-xs text-center text-cokelat-tua/60">
            Belum punya akun atau lupa kata sandi? Hubungi pengelola kos.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
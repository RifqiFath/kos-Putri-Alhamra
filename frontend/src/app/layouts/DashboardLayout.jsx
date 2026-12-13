import React, { useEffect, useRef, useState } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Wallet,
  CheckCircle,
  TrendingUp,
  Wrench,
  FileText,
  CreditCard,
  LogOut,
  Home,
  Menu,
  X,
  User,
  ShieldCheck,
  Users,
  KeyRound,
  Sparkles,
  CalendarCheck,
} from "lucide-react";
import { useAuth } from "../../modules/auth/context/AuthContext";
import { useToast } from "../../shared/context/ToastContext";
import logoAlhamra from "../../shared/assets/logos/logo-alhamra.png";
import LoncengNotifikasi from "../../modules/notifikasi/components/LoncengNotifikasi";

export const DashboardLayout = () => {
  const { pengguna, logout } = useAuth();
  const { tampilkanToast } = useToast();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const [bukaSidebarMobile, setBukaSidebarMobile] = useState(false);
  const [konfirmasiKeluar, setKonfirmasiKeluar] = useState(false);
  const tombolBatalRef = useRef(null);

  // Tombol "Keluar Akun" hanya membuka konfirmasi; keluar sungguhan di sini
  const tanganiLogout = () => {
    setBukaSidebarMobile(false);
    setKonfirmasiKeluar(true);
  };

  const keluarSekarang = () => {
    setKonfirmasiKeluar(false);
    logout();
    tampilkanToast("Kamu berhasil keluar dari sistem.", "info");
    navigate("/");
  };

  // Fokus ke tombol Batal saat dialog terbuka, dan Esc untuk menutup
  useEffect(() => {
    if (!konfirmasiKeluar) return undefined;
    tombolBatalRef.current?.focus();
    const tanganiTombol = (e) => {
      if (e.key === "Escape") setKonfirmasiKeluar(false);
    };
    window.addEventListener("keydown", tanganiTombol);
    return () => window.removeEventListener("keydown", tanganiTombol);
  }, [konfirmasiKeluar]);

  // Navigasi berdasarkan peran
  const dapatkanMenuPeran = () => {
    if (pengguna?.role === "owner") {
      return [
        { label: "Ringkasan Bisnis", path: "/pemilik", ikon: LayoutDashboard },
        {
          label: "Manajemen Keuangan",
          path: "/pemilik/keuangan",
          ikon: Wallet,
        },
        {
          label: "Verifikasi Pembayaran",
          path: "/pemilik/verifikasi",
          ikon: CheckCircle,
        },
        {
          label: "Laporan Kerusakan",
          path: "/pemilik/perbaikan",
          ikon: Wrench,
        },
        { label: "Kelola Penghuni", path: "/pemilik/penghuni", ikon: Users },
        { label: "Laporan Kebersihan", path: "/pemilik/kebersihan", ikon: Sparkles },
        {
          label: "Prediksi Retensi AI",
          path: "/pemilik/prediksi-churn",
          ikon: TrendingUp,
        },
        { label: "Ganti Password", path: "/pemilik/password", ikon: KeyRound },
      ];
    }
    if (pengguna?.role === "staff") {
      return [
        { label: "Dasbor Tugas", path: "/penjaga", ikon: LayoutDashboard },
        {
          label: "Perbaikan Fasilitas",
          path: "/penjaga/perbaikan",
          ikon: Wrench,
        },
        {
          label: "Lapor Kerusakan",
          path: "/penjaga/lapor-kerusakan",
          ikon: FileText,
        },
        {
          label: "Catat Pengeluaran",
          path: "/penjaga/pengeluaran",
          ikon: Wallet,
        },
        { label: "Data Kamar", path: "/penjaga/kamar", ikon: Home },
        { label: "Ganti Password", path: "/penjaga/password", ikon: KeyRound },
      ];
    }
    if (pengguna?.role === "cleaner") {
      return [
        { label: "Checklist Hari Ini", path: "/kebersihan", ikon: Sparkles },
        { label: "Riwayat Kebersihan", path: "/kebersihan/riwayat", ikon: CalendarCheck },
        { label: "Ganti Password", path: "/kebersihan/password", ikon: KeyRound },
      ];
    }
    // Default: tenant
    return [
      {
        label: "Status Kamar & Sewa",
        path: "/penghuni",
        ikon: LayoutDashboard,
      },
      {
        label: "Lapor Kerusakan",
        path: "/penghuni/lapor-kerusakan",
        ikon: FileText,
      },
      {
        label: "Tagihan & Pembayaran",
        path: "/penghuni/tagihan",
        ikon: CreditCard,
      },
      { label: "Ganti Password", path: "/penghuni/password", ikon: KeyRound },
    ];
  };

  const menuAktif = dapatkanMenuPeran();
  const labelPeran =
    pengguna?.role === "owner"
      ? "Pemilik Kos"
      : pengguna?.role === "staff"
        ? "Penjaga Kos"
        : pengguna?.role === "cleaner"
          ? "Petugas Kebersihan"
          : "Penghuni Kos";

  return (
    <div className="min-h-screen bg-latar flex flex-col md:flex-row text-cokelat-tua">
      {/* Sidebar Desktop */}
      {/* sticky + h-screen: sidebar (dan tombol Keluar) tetap terlihat walau halaman di-scroll */}
      <aside className="hidden md:flex flex-col w-72 bg-permukaan border-r border-garis shrink-0 sticky top-0 z-30 h-screen overflow-y-auto p-6">
        {/* Brand */}
        <Link
          to="/"
          className="flex items-center justify-center pb-6 border-b border-garis"
        >
          <img
            src={logoAlhamra}
            alt="Kos Putri Alhamra"
            className="h-20 sm:h-22 w-auto max-h-[88px] object-contain"
          />
        </Link>

        {/* Daftar Navigasi */}
        <nav className="flex-1 space-y-1.5 pt-6" aria-label="Menu Dasbor">
          {menuAktif.map((item) => {
            const Ikon = item.ikon;
            const aktif = lokasi.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all ${
                  aktif
                    ? "bg-marun text-permukaan shadow-sm"
                    : "text-cokelat-tua/75 hover:bg-latar hover:text-marun"
                }`}
              >
                <Ikon
                  className={`w-5 h-5 ${aktif ? "text-kuning-mas" : "text-terakota"}`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bawah Sidebar */}
        <div className="pt-6 border-t border-garis">
          <button
            type="button"
            onClick={tanganiLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Header Mobile */}
      <div className="md:hidden bg-permukaan border-b border-garis px-4 py-2.5 flex items-center justify-between sticky top-0 z-30">
        <Link to="/" className="flex items-center">
          <img
            src={logoAlhamra}
            alt="Kos Putri Alhamra"
            className="h-14 w-auto object-contain"
          />
        </Link>
        <div className="flex items-center gap-1">
        <LoncengNotifikasi varian="ikon" />
        <button
          type="button"
          onClick={() => setBukaSidebarMobile(!bukaSidebarMobile)}
          className="p-2 rounded-lg text-cokelat-tua hover:bg-latar"
          aria-label="Buka menu navigasi dasbor"
        >
          {bukaSidebarMobile ? (
            <X className="w-6 h-6" />
          ) : (
            <Menu className="w-6 h-6" />
          )}
        </button>
        </div>
      </div>

      {/* Menu Mobile Dropdown */}
      {bukaSidebarMobile && (
        <div className="md:hidden bg-permukaan border-b border-garis p-4 space-y-2">
          {menuAktif.map((item) => {
            const Ikon = item.ikon;
            const aktif = lokasi.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setBukaSidebarMobile(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  aktif
                    ? "bg-marun text-permukaan"
                    : "text-cokelat-tua hover:bg-latar"
                }`}
              >
                <Ikon className="w-4 h-4 text-kuning-mas" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <div className="pt-3 border-t border-garis flex justify-end">
            <button
              type="button"
              onClick={tanganiLogout}
              className="text-xs text-rose-700 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Keluar
            </button>
          </div>
        </div>
      )}

      {/* Area Konten Utama */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {/* Lonceng notifikasi desktop: tampil di semua halaman dasbor, semua peran */}
          <div className="hidden md:flex justify-end mb-3">
            <LoncengNotifikasi varian="header" />
          </div>
          <Outlet />
        </div>
      </main>

      {/* Konfirmasi keluar akun */}
      {konfirmasiKeluar && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setKonfirmasiKeluar(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="judul-konfirmasi-keluar"
            aria-describedby="isi-konfirmasi-keluar"
            className="w-full max-w-sm bg-permukaan rounded-2xl border border-garis shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5 text-rose-700" />
              </div>
              <div className="space-y-1">
                <h3 id="judul-konfirmasi-keluar" className="text-base font-bold text-marun">
                  Keluar dari akun?
                </h3>
                <p id="isi-konfirmasi-keluar" className="text-sm text-cokelat-tua/75">
                  Kamu perlu login lagi untuk membuka dasbor
                  {pengguna?.nama_lengkap ? ` sebagai ${pengguna.nama_lengkap}` : ""}.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                ref={tombolBatalRef}
                onClick={() => setKonfirmasiKeluar(false)}
                className="px-4 py-2 rounded-xl border border-garis text-sm font-semibold text-cokelat-tua hover:bg-latar focus:outline-none focus:ring-2 focus:ring-marun/30 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={keluarSekarang}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-rose-400 cursor-pointer"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardLayout;

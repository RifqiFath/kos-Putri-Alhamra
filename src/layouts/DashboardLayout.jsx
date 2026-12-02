<<<<<<< Updated upstream:src/layouts/DashboardLayout.jsx
import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
=======
import React, { useEffect, useState } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
>>>>>>> Stashed changes:frontend/src/layouts/DashboardLayout.jsx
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
<<<<<<< Updated upstream:src/layouts/DashboardLayout.jsx
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import logoAlhamra from '../assets/logos/logo-alhamra.svg';
=======
  Users,
  KeyRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import logoAlhamra from "../assets/logos/logo-alhamra.svg";
import NotifikasiBell from "../components/layout/NotifikasiBell";

// Layar lebar (md ke atas) atau tidak. Dipakai supaya lonceng notifikasi hanya dirender satu kali.
const useLayarLebar = () => {
  const kueri = "(min-width: 768px)";
  const [lebar, setLebar] = useState(
    () => typeof window !== "undefined" && window.matchMedia(kueri).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(kueri);
    const ubah = (e) => setLebar(e.matches);
    media.addEventListener("change", ubah);
    return () => media.removeEventListener("change", ubah);
  }, []);
  return lebar;
};
>>>>>>> Stashed changes:frontend/src/layouts/DashboardLayout.jsx

export const DashboardLayout = () => {
  const { pengguna, logout } = useAuth();
  const { tampilkanToast } = useToast();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const [bukaSidebarMobile, setBukaSidebarMobile] = useState(false);
  const layarLebar = useLayarLebar();

  const tanganiLogout = () => {
    logout();
    tampilkanToast('Kamu berhasil keluar dari sistem.', 'info');
    navigate('/');
  };

  // Navigasi berdasarkan peran
  const dapatkanMenuPeran = () => {
    if (pengguna?.role === 'owner') {
      return [
        { label: 'Ringkasan Bisnis', path: '/pemilik', ikon: LayoutDashboard },
        { label: 'Manajemen Keuangan', path: '/pemilik/keuangan', ikon: Wallet },
        { label: 'Verifikasi Pembayaran', path: '/pemilik/verifikasi', ikon: CheckCircle },
        { label: 'Prediksi Retensi AI', path: '/pemilik/prediksi-churn', ikon: TrendingUp },
      ];
    }
    if (pengguna?.role === 'staff') {
      return [
        { label: 'Dasbor Tugas', path: '/penjaga', ikon: LayoutDashboard },
        { label: 'Perbaikan Fasilitas', path: '/penjaga/perbaikan', ikon: Wrench },
        { label: 'Catat Pengeluaran', path: '/penjaga/pengeluaran', ikon: Wallet },
        { label: 'Data Kamar', path: '/penjaga/kamar', ikon: Home },
      ];
    }
    // Default: tenant
    return [
      { label: 'Status Kamar & Sewa', path: '/penghuni', ikon: LayoutDashboard },
      { label: 'Lapor Kerusakan', path: '/penghuni/lapor-kerusakan', ikon: FileText },
      { label: 'Tagihan & Pembayaran', path: '/penghuni/tagihan', ikon: CreditCard },
    ];
  };

  const menuAktif = dapatkanMenuPeran();
  const labelPeran =
    pengguna?.role === 'owner'
      ? 'Pemilik Kos'
      : pengguna?.role === 'staff'
      ? 'Penjaga Kos'
      : 'Penghuni Kos';

  return (
    <div className="min-h-screen bg-latar flex flex-col md:flex-row text-cokelat-tua">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex flex-col w-72 bg-permukaan border-r border-garis shrink-0 min-h-screen p-6">
        {/* Brand */}
        <Link to="/" className="flex items-center justify-center pb-6 border-b border-garis">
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
                    ? 'bg-marun text-permukaan shadow-sm'
                    : 'text-cokelat-tua/75 hover:bg-latar hover:text-marun'
                }`}
              >
                <Ikon className={`w-5 h-5 ${aktif ? 'text-kuning-mas' : 'text-terakota'}`} />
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
<<<<<<< Updated upstream:src/layouts/DashboardLayout.jsx
        <button
          type="button"
          onClick={() => setBukaSidebarMobile(!bukaSidebarMobile)}
          className="p-2 rounded-lg text-cokelat-tua hover:bg-latar"
          aria-label="Buka menu navigasi dasbor"
        >
          {bukaSidebarMobile ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
=======
        <div className="flex items-center gap-2">
          {!layarLebar && <NotifikasiBell mode="mobile" />}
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
>>>>>>> Stashed changes:frontend/src/layouts/DashboardLayout.jsx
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
                  aktif ? 'bg-marun text-permukaan' : 'text-cokelat-tua hover:bg-latar'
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
          {layarLebar && (
            <div className="flex justify-end mb-4">
              <NotifikasiBell mode="desktop" />
            </div>
          )}
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;

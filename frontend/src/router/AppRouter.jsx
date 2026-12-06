import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

// Layouts
import MainLayout from "../layouts/MainLayout";
import DashboardLayout from "../layouts/DashboardLayout";

// Guard
import ProtectedRoute from "./ProtectedRoute";

// Halaman Publik & Auth
import LandingPage from "../pages/publik/LandingPage";
import HalamanKatalogKamar from "../pages/publik/HalamanKatalogKamar";
import LoginPage from "../pages/auth/LoginPage";
import GantiPassword from "../pages/auth/GantiPassword";
import KelolaPenghuni from "../pages/pemilik/KelolaPenghuni";

// Halaman Dasbor Penghuni (Tenant)
import DasborPenghuni from "../pages/penghuni/DasborPenghuni";
import FormLaporKerusakan from "../pages/penghuni/FormLaporKerusakan";
import RiwayatTagihan from "../pages/penghuni/RiwayatTagihan";

// Halaman Dasbor Penjaga (Staff)
import DasborPenjaga from "../pages/penjaga/DasborPenjaga";
import DaftarPerbaikanFasilitas from "../pages/penjaga/DaftarPerbaikanFasilitas";
import CatatPengeluaranPenjaga from "../pages/penjaga/CatatPengeluaranPenjaga";
import DataKamarPenjaga from "../pages/penjaga/DataKamarPenjaga";

// Halaman Dasbor Pemilik (Owner)
import DasborPemilik from "../pages/pemilik/DasborPemilik";
import ManajemenKeuangan from "../pages/pemilik/ManajemenKeuangan";
import VerifikasiPembayaran from "../pages/pemilik/VerifikasiPembayaran";

import AnalitikPrediksiChurn from "../pages/pemilik/AnalitikPrediksiChurn";
import LaporanKebersihan from "../pages/pemilik/LaporanKebersihan";

// Halaman Petugas Kebersihan
import ChecklistKebersihan from "../pages/kebersihan/ChecklistKebersihan";
import RiwayatKebersihanPetugas from "../pages/kebersihan/RiwayatKebersihanPetugas";

export const AppRouter = () => {
  return (
    <Routes>
      {/* Rute Publik */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/kamar" element={<HalamanKatalogKamar />} />
      </Route>

      {/* Rute Autentikasi */}
      <Route path="/login" element={<LoginPage />} />

      {/* Rute Terproteksi: Penghuni (Tenant)
          Setiap peran hanya boleh membuka halamannya sendiri. Peran lain yang membuka
          URL ini otomatis dialihkan ke dasbornya (lihat ProtectedRoute). */}
      <Route
        path="/penghuni"
        element={
          <ProtectedRoute peranDiizinkan={["tenant"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DasborPenghuni />} />
        <Route path="lapor-kerusakan" element={<FormLaporKerusakan />} />
        <Route path="tagihan" element={<RiwayatTagihan />} />
        <Route path="password" element={<GantiPassword />} />
      </Route>

      {/* Rute Terproteksi: Penjaga (Staff) */}
      <Route
        path="/penjaga"
        element={
          <ProtectedRoute peranDiizinkan={["staff"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DasborPenjaga />} />
        <Route path="perbaikan" element={<DaftarPerbaikanFasilitas />} />
        <Route path="lapor-kerusakan" element={<FormLaporKerusakan />} />
        <Route path="pengeluaran" element={<CatatPengeluaranPenjaga />} />
        <Route path="kamar" element={<DataKamarPenjaga />} />
        <Route path="password" element={<GantiPassword />} />
      </Route>

      {/* Rute Terproteksi: Pemilik (Owner) */}
      <Route
        path="/pemilik"
        element={
          <ProtectedRoute peranDiizinkan={["owner"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DasborPemilik />} />
        <Route path="keuangan" element={<ManajemenKeuangan />} />
        <Route path="verifikasi" element={<VerifikasiPembayaran />} />
        <Route path="perbaikan" element={<DaftarPerbaikanFasilitas />} />
        <Route path="penghuni" element={<KelolaPenghuni />} />
        <Route path="password" element={<GantiPassword />} />
        <Route path="prediksi-churn" element={<AnalitikPrediksiChurn />} />
        <Route path="kebersihan" element={<LaporanKebersihan />} />
      </Route>

      {/* Rute Terproteksi: Petugas Kebersihan */}
      <Route
        path="/kebersihan"
        element={
          <ProtectedRoute peranDiizinkan={["cleaner"]}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ChecklistKebersihan />} />
        <Route path="riwayat" element={<RiwayatKebersihanPetugas />} />
        <Route path="password" element={<GantiPassword />} />
      </Route>

      {/* Fallback ke beranda */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRouter;

import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

// Layouts
import MainLayout from "../layouts/MainLayout";
import DashboardLayout from "../layouts/DashboardLayout";

// Guard
import ProtectedRoute from "./ProtectedRoute";

// Halaman Publik & Auth
import LandingPage from "../../modules/publik/pages/LandingPage";
import HalamanKatalogKamar from "../../modules/publik/pages/HalamanKatalogKamar";
import LoginPage from "../../modules/auth/pages/LoginPage";
import GantiPassword from "../../modules/auth/pages/GantiPassword";
import KelolaPenghuni from "../../modules/penghuni/pages/KelolaPenghuni";

// Halaman Dasbor Penghuni (Tenant)
import DasborPenghuni from "../../modules/penghuni/pages/DasborPenghuni";
import FormLaporKerusakan from "../../modules/laporan/pages/FormLaporKerusakan";
import RiwayatTagihan from "../../modules/keuangan/pages/RiwayatTagihan";

// Halaman Dasbor Penjaga (Staff)
import DasborPenjaga from "../../modules/dasbor/pages/DasborPenjaga";
import DaftarPerbaikanFasilitas from "../../modules/laporan/pages/DaftarPerbaikanFasilitas";
import CatatPengeluaranPenjaga from "../../modules/keuangan/pages/CatatPengeluaranPenjaga";
import DataKamarPenjaga from "../../modules/kamar/pages/DataKamarPenjaga";

// Halaman Dasbor Pemilik (Owner)
import DasborPemilik from "../../modules/dasbor/pages/DasborPemilik";
import ManajemenKeuangan from "../../modules/keuangan/pages/ManajemenKeuangan";
import VerifikasiPembayaran from "../../modules/keuangan/pages/VerifikasiPembayaran";

import AnalitikPrediksiChurn from "../../modules/dasbor/pages/AnalitikPrediksiChurn";
import LaporanKebersihan from "../../modules/kebersihan/pages/LaporanKebersihan";

// Halaman Petugas Kebersihan
import ChecklistKebersihan from "../../modules/kebersihan/pages/ChecklistKebersihan";
import RiwayatKebersihanPetugas from "../../modules/kebersihan/pages/RiwayatKebersihanPetugas";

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

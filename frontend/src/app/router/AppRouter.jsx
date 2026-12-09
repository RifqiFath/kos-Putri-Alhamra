import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

// Layouts
import MainLayout from "../layouts/MainLayout";
import DashboardLayout from "../layouts/DashboardLayout";

// Guard
import ProtectedRoute from "./ProtectedRoute";

// Halaman Publik Utama (Eager untuk LCP tercepat)
import LandingPage from "../../modules/publik/pages/LandingPage";

// Halaman Lainnya (Code-splitting via React.lazy)
const HalamanKatalogKamar = lazy(() => import("../../modules/publik/pages/HalamanKatalogKamar"));
const LoginPage = lazy(() => import("../../modules/auth/pages/LoginPage"));
const GantiPassword = lazy(() => import("../../modules/auth/pages/GantiPassword"));
const KelolaPenghuni = lazy(() => import("../../modules/penghuni/pages/KelolaPenghuni"));

// Halaman Dasbor Penghuni (Tenant)
const DasborPenghuni = lazy(() => import("../../modules/penghuni/pages/DasborPenghuni"));
const FormLaporKerusakan = lazy(() => import("../../modules/laporan/pages/FormLaporKerusakan"));
const RiwayatTagihan = lazy(() => import("../../modules/keuangan/pages/RiwayatTagihan"));

// Halaman Dasbor Penjaga (Staff)
const DasborPenjaga = lazy(() => import("../../modules/dasbor/pages/DasborPenjaga"));
const DaftarPerbaikanFasilitas = lazy(() => import("../../modules/laporan/pages/DaftarPerbaikanFasilitas"));
const CatatPengeluaranPenjaga = lazy(() => import("../../modules/keuangan/pages/CatatPengeluaranPenjaga"));
const DataKamarPenjaga = lazy(() => import("../../modules/kamar/pages/DataKamarPenjaga"));

// Halaman Dasbor Pemilik (Owner)
const DasborPemilik = lazy(() => import("../../modules/dasbor/pages/DasborPemilik"));
const ManajemenKeuangan = lazy(() => import("../../modules/keuangan/pages/ManajemenKeuangan"));
const VerifikasiPembayaran = lazy(() => import("../../modules/keuangan/pages/VerifikasiPembayaran"));
const AnalitikPrediksiChurn = lazy(() => import("../../modules/dasbor/pages/AnalitikPrediksiChurn"));
const LaporanKebersihan = lazy(() => import("../../modules/kebersihan/pages/LaporanKebersihan"));

// Halaman Petugas Kebersihan
const ChecklistKebersihan = lazy(() => import("../../modules/kebersihan/pages/ChecklistKebersihan"));
const RiwayatKebersihanPetugas = lazy(() => import("../../modules/kebersihan/pages/RiwayatKebersihanPetugas"));

export const AppRouter = () => {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-latar text-sm font-semibold text-marun">
          Memuat halaman...
        </div>
      }
    >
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
    </Suspense>
  );
};

export default AppRouter;

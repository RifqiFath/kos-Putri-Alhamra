import axios from "axios";

// Konfigurasi dasar Axios client
const alamatEnv = import.meta.env.VITE_API_BASE_URL;
const halamanHttps =
  typeof window !== "undefined" && window.location.protocol === "https:";
const baseURL =
  alamatEnv && !(halamanHttps && alamatEnv.startsWith("http://"))
    ? alamatEnv
    : "/api/v1";
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor permintaan: selipkan JWT token jika tersedia di penyimpanan lokal
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token_alhamra");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Interceptor respon: standarisasi penanganan galat
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // Sesi tidak berlaku lagi (token kedaluwarsa, password diganti di perangkat lain,
    // atau akun dinonaktifkan) -> bersihkan sesi lalu kembali ke halaman login.
    const urlPermintaan = error.config?.url || "";
    if (
      error.response?.status === 401 &&
      !urlPermintaan.includes("/auth/login") &&
      !urlPermintaan.includes("/auth/me") && // cek sesi saat aplikasi dibuka ditangani AuthContext
      localStorage.getItem("token_alhamra")
    ) {
      localStorage.removeItem("token_alhamra");
      localStorage.removeItem("pengguna_alhamra");
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }

    const pesanGalat =
      error.response?.data?.pesan ||
      error.response?.data?.message ||
      "Terjadi kendala pada jaringan server. Silakan coba kembali.";
    return Promise.reject(new Error(pesanGalat));
  },
);

export default api;

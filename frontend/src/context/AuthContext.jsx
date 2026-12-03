import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

// Role di database (pemilik/penjaga/penghuni) diterjemahkan ke role yang
// dipakai seluruh halaman frontend (owner/staff/tenant), jadi halaman lain
// tidak perlu diubah.
const PERAN_KE_FRONTEND = {
  pemilik: 'owner',
  penjaga: 'staff',
  penghuni: 'tenant',
  kebersihan: 'cleaner', // petugas kebersihan
};

// Akun demo untuk tombol Quick Login. Sekarang benar-benar login ke backend
// memakai akun dari data dummy Supabase.
export const AKUN_DEMO = {
  owner: { username: 'pemilik@alhamra.id', password: 'password123' },
  staff: { username: 'penjaga@alhamra.id', password: 'password123' },
  tenant: { username: 'penghuni@alhamra.id', password: 'password123' },
  cleaner: { username: 'kebersihan@alhamra.id', password: 'password123' },
};

// Ubah bentuk data akun dari backend ke bentuk yang dipakai halaman frontend
const ubahKeFormatFrontend = (akun) => ({
  id: akun.akun_id,
  akun_id: akun.akun_id,
  nama_lengkap: akun.nama,
  email: akun.username,
  username: akun.username,
  role: PERAN_KE_FRONTEND[akun.role] || akun.role,
  role_asli: akun.role,
});

export const AuthProvider = ({ children }) => {
  const [pengguna, setPengguna] = useState(null);
  const [token, setToken] = useState(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);

  const simpanSesi = (tokenBaru, dataPengguna) => {
    localStorage.setItem('token_alhamra', tokenBaru);
    localStorage.setItem('pengguna_alhamra', JSON.stringify(dataPengguna));
    setToken(tokenBaru);
    setPengguna(dataPengguna);
  };

  const hapusSesi = () => {
    localStorage.removeItem('token_alhamra');
    localStorage.removeItem('pengguna_alhamra');
    setToken(null);
    setPengguna(null);
  };

  // Saat aplikasi dibuka: kalau ada token tersimpan, cek ke backend apakah masih berlaku
  useEffect(() => {
    const cekSesi = async () => {
      const tokenTersimpan = localStorage.getItem('token_alhamra');
      if (!tokenTersimpan) {
        setSedangMemuat(false);
        return;
      }
      try {
        // api.js otomatis menyelipkan token dari localStorage
        const hasil = await api.get('/auth/me');
        const dataPengguna = ubahKeFormatFrontend(hasil.data);
        simpanSesi(tokenTersimpan, dataPengguna);
      } catch (galat) {
        // Token kedaluwarsa / tidak valid -> keluar
        console.warn('Sesi tidak berlaku lagi:', galat.message);
        hapusSesi();
      } finally {
        setSedangMemuat(false);
      }
    };
    cekSesi();
  }, []);

  // Login dengan username (email) dan password ke backend
  const login = async (username, password) => {
    setSedangMemuat(true);
    try {
      const hasil = await api.post('/auth/login', { username, password });
      const dataPengguna = ubahKeFormatFrontend(hasil.data.akun);
      simpanSesi(hasil.data.token, dataPengguna);
      return { sukses: true, data: dataPengguna };
    } catch (galat) {
      // api.js sudah mengambil pesan error dari backend (field "pesan")
      return { sukses: false, pesan: galat.message || 'Login gagal' };
    } finally {
      setSedangMemuat(false);
    }
  };

  // Tombol Quick Login di halaman login: login sungguhan memakai akun demo
  const quickLogin = async (peran) => {
    const akun = AKUN_DEMO[peran];
    if (!akun) {
      return { sukses: false, pesan: `Peran '${peran}' tidak ditemukan dalam akun demo.` };
    }
    return login(akun.username, akun.password);
  };

  const logout = () => {
    hapusSesi();
  };

  const apakahPeran = (peranDiizinkan) => {
    if (!pengguna || !pengguna.role) return false;
    if (Array.isArray(peranDiizinkan)) {
      return peranDiizinkan.includes(pengguna.role);
    }
    return pengguna.role === peranDiizinkan;
  };

  const nilai = {
    pengguna,
    token,
    sedangMemuat,
    sudahLogin: Boolean(token && pengguna),
    login,
    quickLogin,
    logout,
    apakahPeran,
  };

  return <AuthContext.Provider value={nilai}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const konteks = useContext(AuthContext);
  if (!konteks) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return konteks;
};

export default AuthContext;
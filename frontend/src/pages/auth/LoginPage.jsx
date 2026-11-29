import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, UserCheck, Wrench, Building } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import logoAlhamra from '../../assets/logos/logo-alhamra.svg';

export const LoginPage = () => {
  const [sedangMemproses, setSedangMemproses] = useState(false);

  const { quickLogin } = useAuth();
  const { tampilkanToast } = useToast();
  const navigate = useNavigate();
  const lokasi = useLocation();

  const ruteAsal = lokasi.state?.dari?.pathname;

  const arahkanSesuaiPeran = (peran) => {
    if (ruteAsal) {
      navigate(ruteAsal, { replace: true });
      return;
    }
    if (peran === 'owner') navigate('/pemilik', { replace: true });
    else if (peran === 'staff') navigate('/penjaga', { replace: true });
    else navigate('/penghuni', { replace: true });
  };

  const tanganiQuickLogin = async (peran) => {
    setSedangMemproses(true);
    const hasil = await quickLogin(peran);
    setSedangMemproses(false);

    if (hasil.sukses) {
      tampilkanToast(`Masuk sebagai ${hasil.data.nama_lengkap}`, 'sukses');
      arahkanSesuaiPeran(hasil.data.role);
    } else {
      tampilkanToast(hasil.pesan || 'Gagal masuk akun.', 'galat');
    }
  };

  const daftarPeran = [
    {
      peran: 'owner',
      judul: 'Pemilik (Owner)',
      deskripsi: 'Bapak Yusuf • Dasbor Keuangan & Verifikasi',
      ikon: Building,
      warnaIkon: 'bg-marun text-kuning-mas',
    },
    {
      peran: 'staff',
      judul: 'Penjaga (Staff)',
      deskripsi: 'Pak Joko • Antrean Perbaikan & Fasilitas',
      ikon: Wrench,
      warnaIkon: 'bg-terakota text-permukaan',
    },
    {
      peran: 'tenant',
      judul: 'Penghuni (Tenant)',
      deskripsi: 'Siti Rahma • Lapor Kerusakan & Tagihan',
      ikon: UserCheck,
      warnaIkon: 'bg-kuning-mas text-cokelat-tua',
    },
  ];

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

        {/* Kartu Utama Login Desktop Windows */}
        <div className="rounded-3xl bg-permukaan border border-garis shadow-xl shadow-marun/8 p-8 sm:p-10 space-y-8">
          {/* Header Logo Resmi */}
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
                Mode debugging — pilih peran untuk langsung masuk ke dasbor
              </p>
            </div>
          </div>

          {/* Daftar Quick Login */}
          <section aria-label="Quick Login Peran" className="space-y-3">
            {daftarPeran.map((item) => {
              const Ikon = item.ikon;
              return (
                <button
                  key={item.peran}
                  type="button"
                  disabled={sedangMemproses}
                  onClick={() => tanganiQuickLogin(item.peran)}
                  className="w-full flex items-center justify-between p-4 rounded-2xl border border-garis bg-latar/60 hover:bg-permukaan hover:border-marun hover:-translate-y-0.5 active:scale-[0.99] text-left transition-all duration-200 group cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.warnaIkon}`}
                    >
                      <Ikon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-marun">
                        {item.judul}
                      </p>
                      <p className="text-xs text-cokelat-tua/70 mt-0.5">
                        {item.deskripsi}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-terakota group-hover:translate-x-1 transition-transform shrink-0" />
                </button>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

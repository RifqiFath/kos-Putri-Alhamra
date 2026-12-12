import React, { useState } from "react";
import { KeyRound, Eye, EyeOff, Loader2 } from "lucide-react";
import { useToast } from "../../../shared/context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { gantiPassword } from "../services/akunService";
import Reveal from "../../../shared/components/common/Reveal";

const kelasInput =
  "w-full px-3 py-2.5 pr-10 rounded-xl border border-garis bg-latar/60 text-sm text-cokelat-tua focus:outline-none focus:border-marun focus:ring-2 focus:ring-marun/15";

const InputSandi = ({ id, label, value, onChange, autoComplete }) => {
  const [tampil, setTampil] = useState(false);
  return (
    <label htmlFor={id} className="block space-y-1.5">
      <span className="text-sm font-semibold text-cokelat-tua">{label}</span>
      <span className="relative block">
        <input
          id={id}
          type={tampil ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          className={kelasInput}
        />
        <button
          type="button"
          onClick={() => setTampil((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-cokelat-tua/50 hover:text-marun cursor-pointer"
          aria-label={tampil ? "Sembunyikan" : "Tampilkan"}
        >
          {tampil ? (
            <EyeOff className="w-4 h-4" />
          ) : (
            <Eye className="w-4 h-4" />
          )}
        </button>
      </span>
    </label>
  );
};

export const GantiPassword = () => {
  const { tampilkanToast } = useToast();
  const { pengguna } = useAuth();
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [pesanGalat, setPesanGalat] = useState("");
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false);

  const simpan = async (e) => {
    e.preventDefault();
    setPesanGalat("");
    if (!lama || !baru || !ulang)
      return setPesanGalat("Semua kolom wajib diisi.");
    if (baru.length < 8)
      return setPesanGalat("Password baru minimal 8 karakter.");
    if (baru !== ulang)
      return setPesanGalat("Ulangi password baru tidak sama.");
    if (baru === lama)
      return setPesanGalat("Password baru harus berbeda dari password lama.");

    setSedangMenyimpan(true);
    try {
      const pesan = await gantiPassword(lama, baru);
      tampilkanToast(pesan || "Password berhasil diganti", "sukses");
      setLama("");
      setBaru("");
      setUlang("");
    } catch (galat) {
      setPesanGalat(galat.message || "Gagal mengganti password.");
    } finally {
      setSedangMenyimpan(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1 pb-6 border-b border-garis">
        <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
          Ganti Password
        </h1>
        <p className="text-sm text-cokelat-tua/75">
          Perbarui kata sandi akun{' '}
          <span className="font-semibold text-marun">{pengguna?.email}</span>
        </p>
      </header>

      <Reveal>
        <form
          onSubmit={simpan}
          className="rounded-3xl bg-permukaan border border-garis p-6 sm:p-8 space-y-5"
          noValidate
        >
        <InputSandi
          id="sandi-lama"
          label="Password lama"
          value={lama}
          onChange={(e) => setLama(e.target.value)}
          autoComplete="current-password"
        />
        <InputSandi
          id="sandi-baru"
          label="Password baru (minimal 8 karakter)"
          value={baru}
          onChange={(e) => setBaru(e.target.value)}
          autoComplete="new-password"
        />
        <InputSandi
          id="sandi-ulang"
          label="Ulangi password baru"
          value={ulang}
          onChange={(e) => setUlang(e.target.value)}
          autoComplete="new-password"
        />

        {pesanGalat && (
          <p
            role="alert"
            className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3"
          >
            {pesanGalat}
          </p>
        )}

        <button
          type="submit"
          disabled={sedangMenyimpan}
          className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-marun text-permukaan text-sm font-bold hover:bg-marun/90 disabled:opacity-60 transition-colors cursor-pointer"
        >
          {sedangMenyimpan ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <KeyRound className="w-4 h-4" />
          )}
          {sedangMenyimpan ? "Menyimpan..." : "Simpan Password Baru"}
        </button>
        </form>
      </Reveal>
    </div>
  );
};

export default GantiPassword;

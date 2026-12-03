import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, RefreshCw, Send, X, Undo2, PartyPopper } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ambilChecklistHariIni, kirimLaporanArea, batalkanLaporanArea,
} from '../../services/kebersihanService';
import { ModalFotoKebersihan, tanggalPanjang, jamWib } from '../../components/kebersihan/FotoKebersihan';

/**
 * Halaman utama petugas kebersihan: tiap area difoto setelah dibersihkan.
 * Foto wajib, catatan opsional. Bisa ganti foto atau batalkan (salah pencet) di hari yang sama.
 */
export const ChecklistKebersihan = () => {
  const { pengguna } = useAuth();
  const { tampilkanToast } = useToast();
  const [data, setData] = useState(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [fotoDibuka, setFotoDibuka] = useState(null);

  // Area yang sedang diisi: { kode, berkas, pratinjau, catatan }
  const [isian, setIsian] = useState(null);
  const [sedangKirim, setSedangKirim] = useState(false);
  const inputFoto = useRef(null);
  const kodeTujuan = useRef(null);

  const muat = useCallback(async () => {
    setSedangMemuat(true);
    try {
      setData(await ambilChecklistHariIni());
    } catch (e) {
      tampilkanToast(e.message || 'Gagal memuat checklist kebersihan.', 'galat');
    } finally {
      setSedangMemuat(false);
    }
  }, [tampilkanToast]);

  useEffect(() => { muat(); }, [muat]);

  // Bersihkan URL pratinjau supaya memori tidak bocor
  useEffect(() => () => { if (isian?.pratinjau) URL.revokeObjectURL(isian.pratinjau); }, [isian]);

  const pilihFoto = (kode) => {
    kodeTujuan.current = kode;
    inputFoto.current.value = '';
    inputFoto.current.click();
  };

  const fotoDipilih = (e) => {
    const berkas = e.target.files?.[0];
    if (!berkas) return;
    if (!berkas.type.startsWith('image/')) {
      tampilkanToast('Pilih berkas foto (JPG/PNG).', 'galat');
      return;
    }
    setIsian({ kode: kodeTujuan.current, berkas, pratinjau: URL.createObjectURL(berkas), catatan: '' });
  };

  const kirim = async () => {
    setSedangKirim(true);
    try {
      const { data: baru, pesan } = await kirimLaporanArea(isian.kode, isian.berkas, isian.catatan);
      setData(baru);
      setIsian(null);
      tampilkanToast(pesan, 'sukses');
    } catch (e) {
      tampilkanToast(e.message || 'Gagal mengirim foto. Coba lagi.', 'galat');
    } finally {
      setSedangKirim(false);
    }
  };

  const batalkan = async (area) => {
    if (!window.confirm(`Batalkan tanda bersih untuk "${area.nama}"?`)) return;
    try {
      const { data: baru, pesan } = await batalkanLaporanArea(area.kode);
      setData(baru);
      tampilkanToast(pesan, 'sukses');
    } catch (e) {
      tampilkanToast(e.message || 'Gagal membatalkan.', 'galat');
    }
  };

  const semuaBeres = data && data.jumlah_selesai === data.total_area;

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pb-5 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Halo, {pengguna?.nama_lengkap || 'Petugas'}
          </h1>
          <p className="text-sm text-cokelat-tua/75">
            {data ? tanggalPanjang(data.tanggal) : 'Memuat...'} · Foto setiap area setelah dibersihkan.
          </p>
        </div>
        <button
          type="button"
          onClick={muat}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:border-marun cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${sedangMemuat ? 'animate-spin' : ''}`} /> Muat ulang
        </button>
      </header>

      {data && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-semibold text-cokelat-tua/75">
            <span>Progres hari ini</span>
            <span>{data.jumlah_selesai} / {data.total_area} area</span>
          </div>
          <div className="h-3 rounded-full bg-latar border border-garis overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-emerald-600 transition-all"
              style={{ width: `${(data.jumlah_selesai / data.total_area) * 100}%` }}
            />
          </div>
        </div>
      )}

      {semuaBeres && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900">
          <PartyPopper className="w-6 h-6 shrink-0" />
          <p className="text-sm font-semibold">Semua area hari ini sudah bersih. Terima kasih! Pemilik sudah diberi tahu.</p>
        </div>
      )}

      {/* input kamera tersembunyi; di HP langsung membuka kamera belakang */}
      <input
        ref={inputFoto}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={fotoDipilih}
      />

      {!data ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-56 rounded-2xl bg-latar animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.area.map((a) => {
            const sedangDiisi = isian?.kode === a.kode;
            const milikSaya = a.petugas_id === pengguna?.akun_id;
            return (
              <article
                key={a.kode}
                className={`rounded-2xl border overflow-hidden ${
                  a.selesai ? 'border-emerald-200 bg-emerald-50/40' : 'border-garis bg-permukaan'
                }`}
              >
                <div className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-cokelat-tua">{a.nama}</h2>
                    <p className={`text-xs mt-0.5 ${a.selesai ? 'text-emerald-800' : 'text-cokelat-tua/60'}`}>
                      {a.selesai
                        ? `Bersih · ${jamWib(a.dicek_pada)}${a.nama_petugas ? ` · ${a.nama_petugas}` : ''}`
                        : 'Belum dibersihkan'}
                    </p>
                  </div>
                  {a.selesai && <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" aria-label="Sudah bersih" />}
                </div>

                {sedangDiisi ? (
                  <div className="px-4 pb-4 space-y-3">
                    <img src={isian.pratinjau} alt="Pratinjau foto" className="w-full aspect-video object-cover rounded-xl border border-garis" />
                    <input
                      type="text"
                      maxLength={300}
                      placeholder="Catatan (opsional), misal: sabun cuci piring habis"
                      value={isian.catatan}
                      onChange={(e) => setIsian((x) => ({ ...x, catatan: e.target.value }))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-xs text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsian(null)}
                        disabled={sedangKirim}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-3 rounded-xl border border-garis text-sm font-semibold text-cokelat-tua cursor-pointer"
                      >
                        <X className="w-4 h-4" /> Batal
                      </button>
                      <button
                        type="button"
                        onClick={kirim}
                        disabled={sedangKirim}
                        className="flex-[2] inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                      >
                        <Send className="w-4 h-4" /> {sedangKirim ? 'Mengirim...' : 'Kirim, Tandai Bersih'}
                      </button>
                    </div>
                  </div>
                ) : a.selesai ? (
                  <div className="px-4 pb-4 space-y-3">
                    {a.foto && (
                      <button
                        type="button"
                        onClick={() => setFotoDibuka({ ...a, tanggal: data.tanggal })}
                        className="block w-full cursor-zoom-in"
                        aria-label={`Lihat foto ${a.nama}`}
                      >
                        <img src={a.foto} alt={`Bukti ${a.nama}`} className="w-full aspect-video object-cover rounded-xl border border-emerald-200" />
                      </button>
                    )}
                    {a.catatan && <p className="text-xs text-cokelat-tua/80">Catatan: {a.catatan}</p>}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => pilihFoto(a.kode)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-garis text-xs font-semibold text-cokelat-tua hover:border-marun cursor-pointer"
                      >
                        <Camera className="w-4 h-4" /> Ganti Foto
                      </button>
                      {milikSaya && (
                        <button
                          type="button"
                          onClick={() => batalkan(a)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Undo2 className="w-4 h-4" /> Batalkan
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="px-4 pb-4">
                    <button
                      type="button"
                      onClick={() => pilihFoto(a.kode)}
                      disabled={Boolean(isian)}
                      className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-xl bg-marun text-permukaan text-sm font-bold hover:bg-marun/90 disabled:opacity-50 cursor-pointer"
                    >
                      <Camera className="w-5 h-5 text-kuning-mas" /> Foto & Tandai Bersih
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ModalFotoKebersihan data={fotoDibuka} onTutup={() => setFotoDibuka(null)} />
    </div>
  );
};

export default ChecklistKebersihan;

import React, { useState, useEffect } from 'react';
import { Receipt, Plus, Wallet } from 'lucide-react';
import {
  catatPengeluaranOperasional,
  ambilSemuaTransaksi,
} from '../services/keuanganService';
import { useToast } from '../../../shared/context/ToastContext';
import formatMataUang from '../../../shared/utils/formatMataUang';
import formatTanggal from '../../../shared/utils/formatTanggal';
import SkeletonLoader from '../../../shared/components/feedback/SkeletonLoader';
import Reveal from '../../../shared/components/common/Reveal';

export const CatatPengeluaranPenjaga = () => {
  const { tampilkanToast } = useToast();

  const [daftarPengeluaran, setDaftarPengeluaran] = useState([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false);

  const [kategori, setKategori] = useState('listrik_air');
  const [nominal, setNominal] = useState('');
  const [tanggalTransaksi, setTanggalTransaksi] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [keterangan, setKeterangan] = useState('');

  const muatPengeluaran = async () => {
    setSedangMemuat(true);
    try {
      const data = await ambilSemuaTransaksi({ jenis_kas: 'pengeluaran' });
      setDaftarPengeluaran(data || []);
    } catch (error) {
      console.error('Gagal memuat pengeluaran:', error);
      tampilkanToast('Gagal memuat daftar pengeluaran.', 'galat');
    } finally {
      setSedangMemuat(false);
    }
  };

  useEffect(() => {
    muatPengeluaran();
  }, []);

  const tanganiSimpan = async (e) => {
    e.preventDefault();
    const nilaiNominal = Number(nominal);

    if (!nilaiNominal || nilaiNominal <= 0) {
      tampilkanToast('Masukkan nominal pengeluaran yang valid.', 'peringatan');
      return;
    }

    if (!keterangan.trim()) {
      tampilkanToast('Masukkan keterangan pengeluaran.', 'peringatan');
      return;
    }

    setSedangMenyimpan(true);
    try {
      await catatPengeluaranOperasional({
        kategori,
        nominal: nilaiNominal,
        keterangan: keterangan.trim(),
        tanggal_transaksi: tanggalTransaksi,
      });

      tampilkanToast('Pengeluaran operasional berhasil dicatat.', 'sukses');
      setNominal('');
      setKeterangan('');
      await muatPengeluaran();
    } catch (error) {
      console.error('Gagal mencatat pengeluaran:', error);
      tampilkanToast('Gagal menyimpan pengeluaran.', 'galat');
    } finally {
      setSedangMenyimpan(false);
    }
  };

  const labelKategori = {
    listrik_air: 'Listrik & Air',
    perbaikan: 'Perbaikan Fasilitas',
    kebersihan: 'Kebersihan & Perlengkapan',
    lain_lain: 'Lain-lain',
    gaji_staff: 'Gaji Staf',
  };

  return (
    <div className="space-y-8">
      <header className="pb-6 border-b border-garis space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
          Catat Pengeluaran Operasional
        </h1>
        <p className="text-sm text-cokelat-tua/75">
          Catat pengeluaran harian lapangan seperti token pompa air, perlengkapan kebersihan, atau ongkos perbaikan kecil.
        </p>
      </header>

      <Reveal>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form Input Pengeluaran */}
          <form
            onSubmit={tanganiSimpan}
            className="lg:col-span-5 rounded-3xl bg-permukaan border border-garis p-6 sm:p-7 space-y-5"
          >
          <h2 className="text-base font-bold text-marun pb-3 border-b border-garis">
            Formulir Pengeluaran Baru
          </h2>

          <div>
            <label
              htmlFor="kategori"
              className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-1.5"
            >
              Kategori
            </label>
            <select
              id="kategori"
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan"
            >
              <option value="listrik_air">Listrik & Air (Token / PDAM)</option>
              <option value="perbaikan">Perbaikan Fasilitas</option>
              <option value="kebersihan">Kebersihan & Perlengkapan</option>
              <option value="lain_lain">Lain-lain</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="nominal"
              className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-1.5"
            >
              Nominal (Rp)
            </label>
            <input
              id="nominal"
              type="number"
              min="1000"
              step="500"
              required
              placeholder="Contoh: 50000"
              value={nominal}
              onChange={(e) => setNominal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan"
            />
          </div>

          <div>
            <label
              htmlFor="tanggal"
              className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-1.5"
            >
              Tanggal Transaksi
            </label>
            <input
              id="tanggal"
              type="date"
              required
              value={tanggalTransaksi}
              onChange={(e) => setTanggalTransaksi(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan"
            />
          </div>

          <div>
            <label
              htmlFor="keterangan"
              className="block text-xs font-bold uppercase tracking-wider text-cokelat-tua mb-1.5"
            >
              Keterangan
            </label>
            <textarea
              id="keterangan"
              rows={3}
              required
              placeholder="Contoh: Beli token listrik pompa air lantai 1"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-garis bg-latar text-sm text-cokelat-tua focus:outline-none focus:ring-2 focus:ring-marun focus:bg-permukaan"
            />
          </div>

          <button
            type="submit"
            disabled={sedangMenyimpan}
            className="tombol-marun w-full py-3 text-sm gap-2 font-semibold"
          >
            <Plus className="w-4 h-4 text-kuning-mas" />
            <span>{sedangMenyimpan ? 'Menyimpan...' : 'Simpan Pengeluaran'}</span>
          </button>
        </form>

        {/* Riwayat Pengeluaran */}
        <div className="lg:col-span-7 rounded-2xl bg-permukaan border border-garis p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-garis">
            <h2 className="text-base font-bold text-marun">
              Riwayat Pengeluaran Tercatat
            </h2>
            <span className="text-xs text-cokelat-tua/65 font-medium">
              {daftarPengeluaran.length} catatan
            </span>
          </div>

          {sedangMemuat ? (
            <div className="space-y-3">
              <SkeletonLoader varian="teks" />
              <SkeletonLoader varian="teks" />
            </div>
          ) : daftarPengeluaran.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Wallet className="w-8 h-8 text-cokelat-tua/35 mx-auto" />
              <p className="text-sm font-bold text-cokelat-tua">
                Belum ada pengeluaran dicatat
              </p>
              <p className="text-xs text-cokelat-tua/65 max-w-xs mx-auto">
                Pengeluaran operasional yang kamu catat akan tampil di sini dan diteruskan ke laporan pemilik.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-garis">
              {daftarPengeluaran.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex items-start justify-between gap-4 text-sm"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Receipt className="w-3.5 h-3.5 text-terakota shrink-0" />
                      <span className="font-bold text-cokelat-tua">
                        {item.keterangan}
                      </span>
                    </div>
                    <p className="text-xs text-cokelat-tua/65">
                      {labelKategori[item.kategori] || item.kategori} &middot;{' '}
                      {formatTanggal(item.tanggal_transaksi)}
                    </p>
                  </div>
                  <span className="font-bold text-rose-700 shrink-0">
                    -{formatMataUang(item.nominal)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        </div>
      </Reveal>
    </div>
  );
};

export default CatatPengeluaranPenjaga;

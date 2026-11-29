import React, { useState } from 'react';
import { Bed } from 'lucide-react';

const DAFTAR_UNIT_KAMAR = Array.from({ length: 20 }, (_, i) => {
  const nomor = String(i + 1).padStart(2, '0');
  const tipe = i < 16 ? 'Tipe Sendiri' : 'Tipe Berdua';
  return {
    nomor: `Kamar ${nomor}`,
    tipe,
    lantai: i < 10 ? 'Lantai 1' : 'Lantai 2',
  };
});

export const DataKamarPenjaga = () => {
  const [filterTipe, setFilterTipe] = useState('semua');

  const kamarTampil = DAFTAR_UNIT_KAMAR.filter((k) => {
    if (filterTipe === 'sendiri') return k.tipe === 'Tipe Sendiri';
    if (filterTipe === 'berdua') return k.tipe === 'Tipe Berdua';
    return true;
  });

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-garis">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-marun tracking-tight">
            Data Kamar & Hunian
          </h1>
          <p className="text-sm text-cokelat-tua/75">
            Daftar 20 unit kamar Kos Putri Alhamra (akses baca untuk keperluan operasional harian).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[
            { id: 'semua', label: 'Semua (20)' },
            { id: 'sendiri', label: 'Sendiri (16)' },
            { id: 'berdua', label: 'Berdua (4)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTipe(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filterTipe === tab.id
                  ? 'bg-marun text-permukaan'
                  : 'bg-permukaan border border-garis text-cokelat-tua/75 hover:bg-latar'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {kamarTampil.map((kamar) => (
          <div
            key={kamar.nomor}
            className="rounded-2xl bg-permukaan border border-garis p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-base text-marun">{kamar.nomor}</span>
              <Bed className="w-4 h-4 text-terakota" />
            </div>
            <div className="space-y-0.5 text-xs text-cokelat-tua/75">
              <p className="font-semibold text-cokelat-tua">{kamar.tipe}</p>
              <p>{kamar.lantai}</p>
            </div>
            <div className="pt-3 border-t border-garis text-xs text-cokelat-tua/60">
              Data penghuni belum terhubung
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DataKamarPenjaga;

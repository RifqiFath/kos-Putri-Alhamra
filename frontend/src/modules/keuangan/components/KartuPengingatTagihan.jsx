import React, { useEffect, useMemo, useState } from 'react';
import { BellRing, Send, Settings2, Save } from 'lucide-react';
import {
  ambilDaftarTagihan, ambilPengaturanPengingat, simpanPengaturanPengingat, kirimPengingatTagihan,
} from '../services/keuanganService';
import { useToast } from '../../../shared/context/ToastContext';
import formatMataUang from '../../../shared/utils/formatMataUang';

const MAKS_HARI = 14;
const kelasInput = 'px-3 py-2 rounded-xl border border-garis bg-latar/60 text-sm text-cokelat-tua focus:outline-none focus:border-marun focus:ring-2 focus:ring-marun/15';

// Tanggal hari ini menurut WIB, "YYYY-MM-DD"
const hariIniWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const selisihHari = (a, b) => {
  const ke = (t) => { const [y, m, d] = t.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((ke(b) - ke(a)) / 86400000);
};
const labelWaktu = (sisa) => (sisa < 0 ? `Terlambat ${-sisa} hari` : sisa === 0 ? 'Jatuh tempo hari ini' : `${sisa} hari lagi`);

// Aturan sama dengan backend: belum lunas, bukti bayar tidak sedang menunggu verifikasi,
// dan (jatuh tempo <= hari ini + N hari). Yang sudah terlambat otomatis ikut.
export const pilihTagihanPengingat = (daftar, hari, hariIni) =>
  daftar
    .filter((t) => (t.status === 'belum_bayar' || t.status === 'ditolak') && selisihHari(hariIni, String(t.jatuh_tempo).slice(0, 10)) <= hari)
    .sort((a, b) => String(a.jatuh_tempo).localeCompare(String(b.jatuh_tempo)));

const KartuPengingatTagihan = () => {
  const { tampilkanToast } = useToast();
  const [pengaturan, setPengaturan] = useState(null);
  const [form, setForm] = useState({ hari: 3, jam: '08:00', aktif: true });
  const [tagihan, setTagihan] = useState([]);
  const [hariKirim, setHariKirim] = useState(3);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [mengirim, setMengirim] = useState(null); // 'semua' | tagihan id
  const [menyimpan, setMenyimpan] = useState(false);
  const [panelPengaturan, setPanelPengaturan] = useState(false);

  const muat = async () => {
    try {
      const [p, t] = await Promise.all([ambilPengaturanPengingat(), ambilDaftarTagihan()]);
      setPengaturan(p);
      setForm({ hari: p.hari_sebelum_jatuh_tempo, jam: p.jam_kirim, aktif: p.is_active });
      setHariKirim(p.hari_sebelum_jatuh_tempo);
      setTagihan(t);
      setGalat('');
    } catch (e) {
      setGalat(e.message || 'Gagal memuat data pengingat.');
    } finally {
      setSedangMemuat(false);
    }
  };
  useEffect(() => { muat(); }, []);

  const hariIni = hariIniWIB();
  const hariValid = Number.isInteger(hariKirim) && hariKirim >= 1 && hariKirim <= MAKS_HARI;
  const terpilih = useMemo(() => (hariValid ? pilihTagihanPengingat(tagihan, hariKirim, hariIni) : []), [tagihan, hariKirim, hariValid, hariIni]);
  const menungguVerifikasi = tagihan.filter((t) => t.status === 'menunggu_verifikasi').length;

  const kirim = async (opsi, kunci) => {
    setMengirim(kunci);
    try {
      const hasil = await kirimPengingatTagihan(opsi);
      tampilkanToast(hasil.pesan, hasil.terkirim > 0 ? 'sukses' : 'info');
      await muat();
    } catch (e) {
      tampilkanToast(e.message || 'Gagal mengirim pengingat.', 'galat');
    } finally {
      setMengirim(null);
    }
  };

  const simpan = async () => {
    if (!Number.isInteger(form.hari) || form.hari < 1 || form.hari > MAKS_HARI) {
      tampilkanToast(`Hari sebelum jatuh tempo harus 1 sampai ${MAKS_HARI}.`, 'peringatan');
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.jam)) {
      tampilkanToast('Jam kirim belum valid.', 'peringatan');
      return;
    }
    setMenyimpan(true);
    try {
      await simpanPengaturanPengingat({ hari_sebelum_jatuh_tempo: form.hari, jam_kirim: form.jam, is_active: form.aktif });
      tampilkanToast('Pengaturan pengingat disimpan.', 'sukses');
      await muat();
    } catch (e) {
      tampilkanToast(e.message || 'Gagal menyimpan pengaturan.', 'galat');
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <section aria-labelledby="judul-pengingat" className="kartu-bento p-6 space-y-5 bg-permukaan">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-garis">
        <div className="flex items-center gap-2">
          <BellRing className="w-5 h-5 text-marun" />
          <div>
            <h2 id="judul-pengingat" className="text-base font-bold text-marun">Pengingat Tagihan</h2>
            <p className="text-xs text-cokelat-tua/70">
              {pengaturan
                ? pengaturan.is_active
                  ? `Otomatis tiap hari pukul ${pengaturan.jam_kirim} WIB untuk tagihan jatuh tempo ${pengaturan.hari_sebelum_jatuh_tempo} hari lagi dan yang sudah terlambat.`
                  : 'Pengiriman otomatis dimatikan. Tombol kirim manual di bawah tetap bisa dipakai.'
                : 'Memuat pengaturan…'}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setPanelPengaturan((v) => !v)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-garis bg-permukaan hover:bg-latar text-xs font-semibold text-marun self-start sm:self-auto">
          <Settings2 className="w-3.5 h-3.5" /> Pengaturan
        </button>
      </div>

      {galat && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">{galat}</p>}

      {panelPengaturan && pengaturan && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end p-4 rounded-2xl bg-latar/50 border border-garis">
          <label className="space-y-1">
            <span className="text-xs font-semibold text-cokelat-tua">Hari sebelum jatuh tempo</span>
            <input type="number" min={1} max={MAKS_HARI} value={Number.isNaN(form.hari) ? '' : form.hari}
              onChange={(e) => setForm((f) => ({ ...f, hari: e.target.value === '' ? NaN : Number(e.target.value) }))} className={`${kelasInput} w-full`} />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-semibold text-cokelat-tua">Jam kirim (WIB)</span>
            <input type="time" value={form.jam} onChange={(e) => setForm((f) => ({ ...f, jam: e.target.value }))} className={`${kelasInput} w-full`} />
          </label>
          <label className="flex items-center gap-2 text-sm text-cokelat-tua pb-2">
            <input type="checkbox" checked={form.aktif} onChange={(e) => setForm((f) => ({ ...f, aktif: e.target.checked }))} />
            Kirim otomatis aktif
          </label>
          <button type="button" onClick={simpan} disabled={menyimpan} className="tombol-marun py-2.5 px-4 text-xs gap-1.5 font-bold disabled:opacity-60">
            <Save className="w-4 h-4 text-kuning-mas" /> {menyimpan ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-end gap-4">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-cokelat-tua">Kirim ke tagihan yang jatuh tempo dalam</span>
          <div className="flex items-center gap-2 flex-wrap">
            {[3, 7].map((n) => (
              <button key={n} type="button" onClick={() => setHariKirim(n)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${hariKirim === n ? 'bg-marun text-kuning-mas border-marun' : 'bg-permukaan text-cokelat-tua border-garis hover:bg-latar'}`}>
                {n} hari
              </button>
            ))}
            <input aria-label="Jumlah hari" type="number" min={1} max={MAKS_HARI} value={Number.isNaN(hariKirim) ? '' : hariKirim}
              onChange={(e) => setHariKirim(e.target.value === '' ? NaN : Number(e.target.value))} className={`${kelasInput} w-20`} />
            <span className="text-xs text-cokelat-tua/70">hari (1–{MAKS_HARI}), ditambah yang sudah terlambat</span>
          </div>
        </div>
        <button type="button" disabled={!hariValid || terpilih.length === 0 || mengirim !== null}
          onClick={() => kirim({ hari: hariKirim }, 'semua')}
          className="tombol-marun py-2.5 px-4 text-xs gap-1.5 font-bold disabled:opacity-50 lg:ml-auto">
          <Send className="w-4 h-4 text-kuning-mas" />
          {mengirim === 'semua' ? 'Mengirim…' : `Kirim ke ${terpilih.length} tagihan`}
        </button>
      </div>
      {!hariValid && <p className="text-xs text-red-700">Isi jumlah hari antara 1 dan {MAKS_HARI}.</p>}

      {sedangMemuat ? (
        <p className="text-sm text-cokelat-tua/60">Memuat tagihan…</p>
      ) : terpilih.length === 0 ? (
        <p className="text-sm text-cokelat-tua/70">Tidak ada tagihan yang perlu diingatkan untuk jendela ini.</p>
      ) : (
        <ul className="divide-y divide-garis/70 border border-garis rounded-2xl overflow-hidden">
          {terpilih.map((t) => {
            const sisa = selisihHari(hariIni, String(t.jatuh_tempo).slice(0, 10));
            return (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm bg-white">
                <div className="min-w-0">
                  <p className="font-semibold text-marun truncate">Kamar {t.nomor_kamar} · {t.nama_penghuni}</p>
                  <p className="text-xs text-cokelat-tua/70">
                    <span className={sisa < 0 ? 'text-red-700 font-bold' : ''}>{labelWaktu(sisa)}</span> · {formatMataUang(t.nominal)}
                    {t.status === 'ditolak' ? ' · bukti sebelumnya ditolak' : ''}
                  </p>
                </div>
                <button type="button" disabled={mengirim !== null} onClick={() => kirim({ tagihanId: t.id }, t.id)}
                  className="shrink-0 px-3 py-1.5 rounded-lg border border-garis text-xs font-semibold text-marun hover:bg-latar disabled:opacity-50">
                  {mengirim === t.id ? 'Mengirim…' : 'Kirim'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[11px] text-cokelat-tua/60 leading-relaxed">
        Pengingat masuk ke semua akun penghuni kamar (kamar berdua: kedua akun). Satu tagihan maksimal satu pengingat per hari.
        Tagihan lunas atau yang buktinya sedang menunggu verifikasi tidak dikirimi{menungguVerifikasi ? ` (${menungguVerifikasi} tagihan menunggu verifikasi saat ini)` : ''}.
      </p>
    </section>
  );
};

export default KartuPengingatTagihan;

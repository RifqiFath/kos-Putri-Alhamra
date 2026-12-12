import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Sparkles,
  RefreshCw,
  Users,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Search,
  BarChart3,
  Info,
  AlertCircle,
  Eye,
  X,
  Send,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ambilPrediksiRetensi, kirimRingkasanRetensiKanal } from '../services/prediksiService';
import { labelTipeKamar, adalahBerdua } from '../../kamar/utils/ketersediaanKamar';
import SkeletonLoader from '../../../shared/components/feedback/SkeletonLoader';
import { useToast } from '../../../shared/context/ToastContext';

const TAB_FILTER = [
  { kunci: 'semua', label: 'Semua' },
  { kunci: 'tinggi', label: 'Tinggi' },
  { kunci: 'sedang', label: 'Sedang' },
  { kunci: 'rendah', label: 'Rendah' },
  { kunci: 'data_kurang', label: 'Data Kurang' },
];

const KONFIG_RISIKO = {
  tinggi: {
    label: 'TINGGI',
    warnaBatang: '#be123c',
    warnaBar: 'bg-rose-600',
    kelasBadge: 'bg-rose-100 text-rose-800 border border-rose-200',
  },
  sedang: {
    label: 'SEDANG',
    warnaBatang: '#d97706',
    warnaBar: 'bg-amber-500',
    kelasBadge: 'bg-amber-100 text-amber-800 border border-amber-200',
  },
  rendah: {
    label: 'RENDAH',
    warnaBatang: '#047857',
    warnaBar: 'bg-emerald-600',
    kelasBadge: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  },
  data_kurang: {
    label: 'DATA KURANG',
    warnaBatang: '#94a3b8',
    warnaBar: 'bg-slate-400',
    kelasBadge: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
  tidak_tersedia: {
    label: 'BELUM DIHITUNG',
    warnaBatang: '#cbd5e1',
    warnaBar: 'bg-slate-300',
    kelasBadge: 'bg-latar text-cokelat-tua/70 border border-garis',
  },
};

const formatPersenSkor = (skor) => {
  if (skor === null || skor === undefined || !Number.isFinite(Number(skor))) return null;
  return Math.round(Number(skor) * 100);
};

const formatWaktuSingkat = (iso) => {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
};

const KotakTooltipRisiko = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="rounded-xl border border-garis bg-permukaan px-3 py-2 shadow-md text-xs space-y-0.5">
      <p className="font-bold text-marun">{item.label}</p>
      <p className="text-cokelat-tua flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: item.warna }} aria-hidden="true" />
        <span>
          <strong>{item.jumlah}</strong> penghuni ({item.persen}%)
        </span>
      </p>
    </div>
  );
};

const BadgeRisiko = ({ risiko, perluDitinjau }) => {
  const cfg = KONFIG_RISIKO[risiko] || KONFIG_RISIKO.data_kurang;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${cfg.kelasBadge}`}>
        {cfg.label}
      </span>
      {perluDitinjau && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-kuning-mas/25 text-cokelat-tua border border-kuning-mas/50">
          <Eye className="w-3 h-3 text-terakota" />
          Perlu Ditinjau
        </span>
      )}
    </div>
  );
};

const KELAS_PILL_FAKTOR = {
  tinggi: 'bg-rose-50 text-rose-800 border-rose-200',
  sedang: 'bg-amber-50 text-amber-800 border-amber-200',
  rendah: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const DaftarFaktorRisiko = ({ faktor, risiko }) => {
  if (!Array.isArray(faktor) || faktor.length === 0) return null;
  const kelasWarna = KELAS_PILL_FAKTOR[risiko] || 'bg-latar text-cokelat-tua/75 border-garis';
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {faktor.map((alasan, indeks) => (
        <span
          key={`${indeks}-${alasan}`}
          className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-medium border leading-snug ${kelasWarna}`}
        >
          {alasan}
        </span>
      ))}
    </div>
  );
};

const BarSkorRisiko = ({ skor, risiko }) => {
  const persen = formatPersenSkor(skor);
  if (persen === null) {
    return <span className="text-xs text-cokelat-tua/50 font-medium">—</span>;
  }
  const cfg = KONFIG_RISIKO[risiko] || KONFIG_RISIKO.data_kurang;
  return (
    <div className="min-w-[110px] space-y-1">
      <div className="flex items-center justify-between text-xs font-bold text-cokelat-tua">
        <span>{persen}%</span>
      </div>
      <div className="h-2 w-full rounded-full bg-latar border border-garis/60 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${cfg.warnaBar}`}
          style={{ width: `${Math.min(Math.max(persen, 4), 100)}%` }}
        />
      </div>
    </div>
  );
};

export const AnalitikPrediksiChurn = () => {
  const { tampilkanToast } = useToast();
  const [data, setData] = useState(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [sedangKirimRingkasan, setSedangKirimRingkasan] = useState(false);
  const [galat, setGalat] = useState('');
  const [filterRisiko, setFilterRisiko] = useState('semua');
  const [kataCari, setKataCari] = useState('');

  const muatPrediksi = useCallback(async (paksa = false) => {
    setSedangMemuat(true);
    setGalat('');
    try {
      const hasil = await ambilPrediksiRetensi(paksa);
      setData(hasil);
    } catch (err) {
      setGalat(err.message || 'Gagal memuat prediksi retensi penghuni. Silakan coba kembali.');
    } finally {
      setSedangMemuat(false);
    }
  }, []);

  useEffect(() => {
    muatPrediksi(false);
  }, [muatPrediksi]);

  const tanganiKirimRingkasan = async () => {
    if (sedangKirimRingkasan || sedangMemuat || data?.ai_tersedia !== true) return;
    setSedangKirimRingkasan(true);
    try {
      const hasil = await kirimRingkasanRetensiKanal();
      if (hasil?.duplikat) {
        tampilkanToast('Ringkasan baru saja dikirim dalam 1 menit terakhir.', 'info');
      } else if ((hasil?.terkirim_telegram || 0) > 0 || (hasil?.terkirim_whatsapp || 0) > 0) {
        tampilkanToast('Ringkasan retensi berhasil dikirim ke Telegram/WA pemilik.', 'sukses');
      } else {
        tampilkanToast('Kanal Telegram/WA belum dikonfigurasi pada layanan AI.', 'peringatan');
      }
    } catch (err) {
      tampilkanToast(
        err.message || 'Gagal mengirim ringkasan retensi ke Telegram/WA.',
        'galat',
      );
    } finally {
      setSedangKirimRingkasan(false);
    }
  };

  const ringkasan = data?.ringkasan || {
    total_penghuni: 0,
    tinggi: 0,
    sedang: 0,
    rendah: 0,
    data_kurang: 0,
  };
  const daftar = useMemo(() => (Array.isArray(data?.daftar) ? data.daftar : []), [data]);
  const aiTersedia = data?.ai_tersedia === true;

  const jumlahPerluDitinjau = useMemo(
    () => daftar.filter((p) => p.perlu_ditinjau).length,
    [daftar],
  );

  const hitungPersen = (nilai) =>
    ringkasan.total_penghuni > 0 ? Math.round((nilai / ringkasan.total_penghuni) * 100) : 0;

  const dataGrafik = useMemo(
    () => [
      {
        kunci: 'tinggi',
        label: 'Tinggi',
        jumlah: ringkasan.tinggi,
        persen: hitungPersen(ringkasan.tinggi),
        warna: KONFIG_RISIKO.tinggi.warnaBatang,
      },
      {
        kunci: 'sedang',
        label: 'Sedang',
        jumlah: ringkasan.sedang,
        persen: hitungPersen(ringkasan.sedang),
        warna: KONFIG_RISIKO.sedang.warnaBatang,
      },
      {
        kunci: 'rendah',
        label: 'Rendah',
        jumlah: ringkasan.rendah,
        persen: hitungPersen(ringkasan.rendah),
        warna: KONFIG_RISIKO.rendah.warnaBatang,
      },
      {
        kunci: 'data_kurang',
        label: 'Data Kurang',
        jumlah: ringkasan.data_kurang,
        persen: hitungPersen(ringkasan.data_kurang),
        warna: KONFIG_RISIKO.data_kurang.warnaBatang,
      },
    ],
    [ringkasan],
  );

  const jumlahTab = useMemo(
    () => ({
      semua: daftar.length,
      tinggi: daftar.filter((p) => p.risiko === 'tinggi').length,
      sedang: daftar.filter((p) => p.risiko === 'sedang').length,
      rendah: daftar.filter((p) => p.risiko === 'rendah').length,
      data_kurang: daftar.filter((p) => p.risiko === 'data_kurang').length,
    }),
    [daftar],
  );

  const daftarTersaring = useMemo(() => {
    const q = kataCari.trim().toLowerCase();
    return daftar.filter((item) => {
      if (filterRisiko !== 'semua' && item.risiko !== filterRisiko) return false;
      if (!q) return true;
      const namaCocok = String(item.nama || '').toLowerCase().includes(q);
      const kamarCocok = String(item.nomor_kamar || '').toLowerCase().includes(q);
      return namaCocok || kamarCocok;
    });
  }, [daftar, filterRisiko, kataCari]);

  return (
    <div className="space-y-6">
      {/* <!-- dikerjakan oleh Afdhal Fidi Ansori & Muhammad Rifqi Fathurrahman --> */}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-garis">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-marun">Prediksi Retensi Penghuni (AI Churn Risk)</h1>
            {!sedangMemuat && !galat && data && (
              aiTersedia ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  AI Aktif{data.versi_model ? ` · ${data.versi_model}` : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Layanan AI Tidak Tersedia
                </span>
              )
            )}
          </div>
          <p className="text-sm text-cokelat-tua/75 mt-1">
            Pemantauan risiko penghuni tidak memperpanjang sewa berdasarkan ketepatan bayar, riwayat keluhan, dan masa kontrak aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {data?.diperbarui_pada && !sedangMemuat && (
            <span className="text-xs text-cokelat-tua/60 hidden sm:inline">
              Diperbarui: {formatWaktuSingkat(data.diperbarui_pada)}
            </span>
          )}
          <button
            type="button"
            onClick={tanganiKirimRingkasan}
            disabled={sedangMemuat || sedangKirimRingkasan || !aiTersedia}
            className="tombol-marun py-2 px-4 text-xs font-bold gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className={`w-3.5 h-3.5 ${sedangKirimRingkasan ? 'animate-pulse' : ''}`} />
            <span>{sedangKirimRingkasan ? 'Mengirim…' : 'Kirim Ringkasan ke Telegram'}</span>
          </button>
          <button
            type="button"
            onClick={() => muatPrediksi(true)}
            disabled={sedangMemuat}
            className="tombol-garis py-2 px-4 text-xs font-bold gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-marun ${sedangMemuat ? 'animate-spin' : ''}`} />
            <span>{sedangMemuat ? 'Memuat…' : 'Muat Ulang'}</span>
          </button>
        </div>
      </div>

      {/* State Error Server / Jaringan */}
      {galat && !sedangMemuat && (
        <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-rose-900">Gagal Memuat Analisis Prediksi Retensi</h2>
              <p className="text-xs text-rose-800/85 mt-0.5">{galat}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => muatPrediksi(true)}
            className="tombol-marun py-2 px-4 text-xs font-bold gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Banner Peringatan Ramah Saat AI Tidak Tersedia */}
      {!sedangMemuat && !galat && data && !aiTersedia && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-amber-950">Layanan Prediksi AI Sedang Tidak Tersedia</h2>
              <p className="text-xs text-amber-900/80 mt-0.5">
                {data.pesan_ai || 'Server AI tidak merespons. Data profil penghuni aktif tetap ditampilkan tanpa skor risiko.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => muatPrediksi(true)}
            className="tombol-kuning py-2 px-4 text-xs font-bold gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Skeleton Loading */}
      {sedangMemuat ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <SkeletonLoader varian="kartu" />
            <SkeletonLoader varian="kartu" />
            <SkeletonLoader varian="kartu" />
            <SkeletonLoader varian="kartu" />
          </div>
          <div className="kartu-bento p-6">
            <SkeletonLoader varian="persegi" tinggi="h-56" />
          </div>
          <div className="kartu-bento p-6">
            <SkeletonLoader varian="persegi" tinggi="h-10" jumlah={5} />
          </div>
        </div>
      ) : data ? (
        <>
          {/* 4 Kartu Ringkasan KPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="kartu-bento p-5 space-y-2 border-marun/20 bg-gradient-to-br from-permukaan to-kuning-mas/10">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-marun">
                  Total Penghuni Aktif
                </span>
                <div className="w-8 h-8 rounded-xl bg-marun text-kuning-mas flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-marun">{ringkasan.total_penghuni}</p>
              <p className="text-xs text-cokelat-tua/70">
                {aiTersedia
                  ? `${jumlahPerluDitinjau} penghuni ditandai perlu ditinjau`
                  : 'Menunggu koneksi layanan AI'}
              </p>
            </div>

            <div className="kartu-bento p-5 space-y-2 border-rose-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-800">
                  Risiko Tinggi
                </span>
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-rose-700">
                {aiTersedia ? ringkasan.tinggi : '—'}
              </p>
              <p className="text-xs text-cokelat-tua/70">
                {aiTersedia
                  ? `${hitungPersen(ringkasan.tinggi)}% dari penghuni aktif · Prioritas tindak lanjut`
                  : 'Skor belum tersedia'}
              </p>
            </div>

            <div className="kartu-bento p-5 space-y-2 border-amber-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Risiko Sedang
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-amber-700">
                {aiTersedia ? ringkasan.sedang : '—'}
              </p>
              <p className="text-xs text-cokelat-tua/70">
                {aiTersedia
                  ? `${hitungPersen(ringkasan.sedang)}% dari penghuni aktif · Pantau berkala`
                  : 'Skor belum tersedia'}
              </p>
            </div>

            <div className="kartu-bento p-5 space-y-2 border-emerald-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Risiko Rendah
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-emerald-700">
                {aiTersedia ? ringkasan.rendah : '—'}
              </p>
              <p className="text-xs text-cokelat-tua/70">
                {aiTersedia
                  ? `${hitungPersen(ringkasan.rendah)}% dari penghuni aktif · Cenderung perpanjang`
                  : 'Skor belum tersedia'}
              </p>
            </div>
          </div>

          {/* Grafik Distribusi Risiko + Info Model */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section
              aria-labelledby="judul-grafik-risiko"
              className="kartu-bento p-5 sm:p-6 lg:col-span-2 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-terakota" />
                  <h2 id="judul-grafik-risiko" className="text-base font-bold text-marun">
                    Distribusi Kategori Risiko Penghuni
                  </h2>
                </div>
                <span className="text-xs text-cokelat-tua/65">
                  Satuan: jumlah penghuni aktif
                </span>
              </div>

              {!aiTersedia || ringkasan.total_penghuni === 0 ? (
                <div className="h-60 rounded-xl bg-latar/70 border border-dashed border-garis flex flex-col items-center justify-center text-center px-4 gap-2">
                  <BarChart3 className="w-10 h-10 text-terakota/60" />
                  <p className="text-sm font-semibold text-cokelat-tua">
                    {ringkasan.total_penghuni === 0
                      ? 'Belum ada penghuni aktif untuk dianalisis'
                      : 'Grafik distribusi menunggu layanan AI aktif'}
                  </p>
                  <p className="text-xs text-cokelat-tua/65 max-w-sm">
                    {ringkasan.total_penghuni === 0
                      ? 'Tambahkan penghuni aktif terlebih dahulu agar model dapat menghitung probabilitas retensi.'
                      : 'Klik Muat Ulang setelah layanan AI kembali online untuk melihat distribusi skor risiko.'}
                  </p>
                </div>
              ) : (
                <div
                  role="img"
                  aria-label={`Grafik distribusi risiko retensi: ${ringkasan.tinggi} tinggi, ${ringkasan.sedang} sedang, ${ringkasan.rendah} rendah, ${ringkasan.data_kurang} data kurang.`}
                  style={{ width: '100%', height: 250 }}
                >
                  <ResponsiveContainer>
                    <BarChart data={dataGrafik} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E6" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4a3b39' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4a3b39' }} />
                      <Tooltip content={<KotakTooltipRisiko />} cursor={{ fill: 'rgba(227, 189, 103, 0.14)' }} />
                      <Bar dataKey="jumlah" name="Jumlah Penghuni" radius={[10, 10, 0, 0]} maxBarSize={64}>
                        {dataGrafik.map((entry) => (
                          <Cell key={entry.kunci} fill={entry.warna} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Panel Ringkasan Model & Panduan Membaca Skor */}
            <aside className="kartu-bento p-5 sm:p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-terakota">
                  <Sparkles className="w-5 h-5" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-cokelat-tua">
                    Panduan Interpretasi Skor
                  </h2>
                </div>
                <div className="space-y-2.5 text-xs text-cokelat-tua/85">
                  <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80">
                    <p className="font-bold text-rose-800">Risiko Tinggi (≥ 70%)</p>
                    <p className="mt-0.5 text-cokelat-tua/75">
                      Peluang tidak memperpanjang tinggi. Disarankan menghubungi penghuni lebih awal dan mengevaluasi keluhan aktif.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                    <p className="font-bold text-amber-800">Risiko Sedang (40% – 69%)</p>
                    <p className="mt-0.5 text-cokelat-tua/75">
                      Perlu pemantauan berkala menjelang jatuh tempo atau akhir periode kontrak.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                    <p className="font-bold text-emerald-800">Risiko Rendah (&lt; 40%)</p>
                    <p className="mt-0.5 text-cokelat-tua/75">
                      Pola pembayaran dan kenyamanan hunian stabil; kemungkinan perpanjangan tinggi.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-garis text-[11px] text-cokelat-tua/70 space-y-1">
                <p>
                  <span className="font-semibold text-cokelat-tua">Versi Model:</span>{' '}
                  {data.versi_model || 'Tidak tersedia'}
                </p>
                <p>
                  <span className="font-semibold text-cokelat-tua">Data Kurang:</span>{' '}
                  {ringkasan.data_kurang} penghuni
                </p>
              </div>
            </aside>
          </div>

          {/* Daftar / Tabel Penghuni Berisiko */}
          <section aria-labelledby="judul-tabel-penghuni" className="kartu-bento p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 id="judul-tabel-penghuni" className="text-base font-bold text-marun">
                  Daftar Skor Risiko Penghuni Aktif
                </h2>
                <p className="text-xs text-cokelat-tua/70 mt-0.5">
                  Diurutkan otomatis dari skor risiko tertinggi ke terendah agar prioritas retensi langsung terlihat.
                </p>
              </div>

              {/* Pencarian */}
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-cokelat-tua/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={kataCari}
                  onChange={(e) => setKataCari(e.target.value)}
                  placeholder="Cari nama atau nomor kamar…"
                  aria-label="Cari penghuni berdasarkan nama atau nomor kamar"
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-garis bg-latar/60 text-xs text-cokelat-tua placeholder:text-cokelat-tua/50 focus:outline-none focus:ring-2 focus:ring-kuning-mas/60 focus:border-terakota"
                />
                {kataCari && (
                  <button
                    type="button"
                    onClick={() => setKataCari('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-cokelat-tua/50 hover:text-marun"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Filter Tab Risiko */}
            <div className="flex items-center gap-2 flex-wrap">
              {TAB_FILTER.map((tab) => {
                const aktif = filterRisiko === tab.kunci;
                return (
                  <button
                    key={tab.kunci}
                    type="button"
                    onClick={() => setFilterRisiko(tab.kunci)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      aktif
                        ? 'bg-marun text-permukaan shadow-sm'
                        : 'bg-latar text-cokelat-tua border border-garis hover:border-terakota/50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        aktif ? 'bg-kuning-mas text-marun' : 'bg-permukaan text-cokelat-tua/75 border border-garis'
                      }`}
                    >
                      {jumlahTab[tab.kunci] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Isi Daftar */}
            {daftarTersaring.length === 0 ? (
              <div className="py-12 px-4 rounded-xl bg-latar/50 border border-dashed border-garis text-center space-y-2">
                <p className="text-sm font-semibold text-cokelat-tua">
                  {daftar.length === 0
                    ? 'Belum ada penghuni aktif yang terdaftar.'
                    : 'Tidak ada penghuni yang cocok dengan filter atau pencarian.'}
                </p>
                {(filterRisiko !== 'semua' || kataCari) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterRisiko('semua');
                      setKataCari('');
                    }}
                    className="text-xs font-bold text-terakota hover:underline"
                  >
                    Reset filter &amp; pencarian
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Tabel Desktop */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-garis">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-latar border-b border-garis text-[11px] uppercase tracking-wider text-cokelat-tua/75">
                        <th className="py-3 px-4 font-bold">Penghuni &amp; Kamar</th>
                        <th className="py-3 px-3 font-bold text-center">Durasi Hunian</th>
                        <th className="py-3 px-3 font-bold text-center">Telat Bayar</th>
                        <th className="py-3 px-3 font-bold text-center">Keluhan</th>
                        <th className="py-3 px-3 font-bold text-center">Sisa Kontrak</th>
                        <th className="py-3 px-4 font-bold">Skor Risiko</th>
                        <th className="py-3 px-4 font-bold">Status Risiko</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-garis/70 text-xs">
                      {daftarTersaring.map((item) => (
                        <tr
                          key={`${item.penghuni_id}-${item.hunian_id}`}
                          className="hover:bg-latar/50 transition-colors"
                        >
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-marun text-sm">{item.nama}</p>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span className="font-semibold text-cokelat-tua/80">
                                Kamar {item.nomor_kamar || '-'}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  adalahBerdua(item.tipe_kamar)
                                    ? 'bg-terakota/15 text-terakota border border-terakota/30'
                                    : 'bg-latar text-cokelat-tua border border-garis'
                                }`}
                              >
                                {labelTipeKamar(item.tipe_kamar)}
                              </span>
                            </div>
                            <DaftarFaktorRisiko faktor={item.faktor_risiko} risiko={item.risiko} />
                          </td>
                          <td className="py-3.5 px-3 text-center font-semibold text-cokelat-tua">
                            {item.durasi_hunian !== null && item.durasi_hunian !== undefined
                              ? `${item.durasi_hunian} bln`
                              : '—'}
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <p className={`font-bold ${item.telat_bayar > 0 ? 'text-rose-700' : 'text-cokelat-tua'}`}>
                              {item.telat_bayar}x
                            </p>
                            {item.rata_hari_telat > 0 && (
                              <p className="text-[11px] text-cokelat-tua/60">
                                rata {item.rata_hari_telat} hr
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <p className="font-bold text-cokelat-tua">{item.total_keluhan}</p>
                            {item.rata_hari_penyelesaian > 0 && (
                              <p className="text-[11px] text-cokelat-tua/60">
                                selesai ~{item.rata_hari_penyelesaian} hr
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-center font-semibold text-cokelat-tua">
                            {item.sisa_hari_kontrak !== null && item.sisa_hari_kontrak !== undefined
                              ? `${item.sisa_hari_kontrak} hari`
                              : '—'}
                          </td>
                          <td className="py-3.5 px-4">
                            <BarSkorRisiko skor={item.skor_risiko} risiko={item.risiko} />
                          </td>
                          <td className="py-3.5 px-4">
                            <BadgeRisiko risiko={item.risiko} perluDitinjau={item.perlu_ditinjau} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Kartu Responsif Ponsel */}
                <div className="md:hidden space-y-3">
                  {daftarTersaring.map((item) => (
                    <div
                      key={`${item.penghuni_id}-${item.hunian_id}`}
                      className="p-4 rounded-2xl border border-garis bg-latar/40 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-marun text-sm">{item.nama}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap text-xs">
                            <span className="font-semibold text-cokelat-tua/80">
                              Kamar {item.nomor_kamar || '-'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-permukaan text-cokelat-tua border border-garis">
                              {labelTipeKamar(item.tipe_kamar)}
                            </span>
                          </div>
                          <DaftarFaktorRisiko faktor={item.faktor_risiko} risiko={item.risiko} />
                        </div>
                        <BadgeRisiko risiko={item.risiko} perluDitinjau={item.perlu_ditinjau} />
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-garis/60">
                        <div>
                          <span className="text-cokelat-tua/60 block text-[11px]">Durasi Hunian</span>
                          <span className="font-bold text-cokelat-tua">
                            {item.durasi_hunian !== null && item.durasi_hunian !== undefined
                              ? `${item.durasi_hunian} bln`
                              : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-cokelat-tua/60 block text-[11px]">Sisa Kontrak</span>
                          <span className="font-bold text-cokelat-tua">
                            {item.sisa_hari_kontrak !== null && item.sisa_hari_kontrak !== undefined
                              ? `${item.sisa_hari_kontrak} hari`
                              : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-cokelat-tua/60 block text-[11px]">Telat Bayar</span>
                          <span className={`font-bold ${item.telat_bayar > 0 ? 'text-rose-700' : 'text-cokelat-tua'}`}>
                            {item.telat_bayar}x
                            {item.rata_hari_telat > 0 ? ` (rata ${item.rata_hari_telat} hr)` : ''}
                          </span>
                        </div>
                        <div>
                          <span className="text-cokelat-tua/60 block text-[11px]">Keluhan</span>
                          <span className="font-bold text-cokelat-tua">
                            {item.total_keluhan}
                            {item.rata_hari_penyelesaian > 0 ? ` (~${item.rata_hari_penyelesaian} hr)` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-garis/60">
                        <span className="text-[11px] text-cokelat-tua/60 block mb-1">Skor Risiko Churn</span>
                        <BarSkorRisiko skor={item.skor_risiko} risiko={item.risiko} />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Catatan Transparansi AI */}
          <div className="p-4 rounded-2xl bg-latar border border-garis flex items-start gap-3 text-xs text-cokelat-tua/80">
            <Info className="w-4 h-4 text-terakota shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-marun">Catatan Transparansi Model AI:</strong> Prediksi retensi ini berfungsi sebagai{' '}
              <em>peringatan dini</em> yang dilatih menggunakan data simulasi &amp; operasional kos untuk membantu pemilik
              memprioritaskan komunikasi dengan penghuni. Keputusan akhir tetap berada di tangan pengelola setelah meninjau
              kondisi penghuni secara langsung.
            </p>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default AnalitikPrediksiChurn;

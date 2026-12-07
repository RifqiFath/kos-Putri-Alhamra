import React, { useState } from 'react';
import {
  Bed,
  MapPin,
  CheckCircle2,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Camera,
  Coffee,
  Car,
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
} from 'lucide-react';
import formatMataUang from '../../../shared/utils/formatMataUang';

export const LandingPage = () => {
  const nomorWhatsApp = '6281371958826';
  const urlGoogleMaps = 'https://maps.app.goo.gl/PycGPbLDyoL2gSMo7';

  // State untuk FAQ accordion
  const [faqTerbuka, setFaqTerbuka] = useState(null);

  const toggleFaq = (indeks) => {
    setFaqTerbuka(faqTerbuka === indeks ? null : indeks);
  };

  const pesanWhatsApp = (pesan) =>
    `https://wa.me/${nomorWhatsApp}?text=${encodeURIComponent(pesan)}`;

  // Data tipe kamar dengan struktur seragam dan data sesuai masing-masing tipe
  const daftarTipeKamar = [
    {
      id: 'sendiri',
      nama: 'Kamar Tipe Sendiri',
      jumlahUnit: '16 Kamar',
      deskripsi:
        'Kamar privat yang tenang dan nyaman, dirancang bagi mahasiswi yang membutuhkan ruang istirahat dan fokus belajar mandiri.',
      harga: 700000,
      hargaBaru: 800000,
      fasilitas: [
        'Kamar mandi dalam privat',
        'Kasur empuk, bantal, dan lemari pakaian (Full Furnished)',
        'Lantai granit sejuk dan mudah dirawat',
        'Biaya air bersih sudah termasuk dalam sewa',
        'Meteran token listrik mandiri per unit kamar',
        'Akses WiFi bersama tanpa biaya tambahan',
      ],
      labelTombol: 'Pesan Kamar Tipe Sendiri',
      pesanWa:
        'Halo Pak Yusuf, saya berminat memesan Kamar Tipe Sendiri di Kos Putri Alhamra.',
    },
    {
      id: 'berdua',
      nama: 'Kamar Tipe Berdua',
      jumlahUnit: '4 Kamar',
      deskripsi:
        'Dirancang untuk dihuni 2 orang mahasiswi (teman kuliah atau saudara) agar biaya sewa bulanan terasa lebih hemat.',
      harga: 900000,
      hargaBaru: 1100000,
      fasilitas: [
        'Kamar mandi dalam privat',
        'Kapasitas 2 orang dengan kasur, bantal, dan lemari lengkap',
        'Lantai granit sejuk dan mudah dirawat',
        'Biaya air bersih sudah termasuk dalam sewa',
        'Meteran token listrik mandiri per unit kamar',
        'Akses WiFi bersama tanpa biaya tambahan',
      ],
      labelTombol: 'Tanya Kamar Tipe Berdua',
      pesanWa:
        'Halo Pak Yusuf, saya ingin menanyakan ketersediaan Kamar Tipe Berdua di Kos Putri Alhamra.',
    },
  ];

  // Data Fasilitas dengan Angka Editorial
  const daftarFasilitasEditorial = [
    {
      nomor: '01',
      judul: 'Kamar Mandi Dalam Privat',
      deskripsi:
        'Setiap kamar dilengkapi kamar mandi dalam pribadi yang higienis, menjamin privasi penuh bagi mahasiswi.',
      highlight: 'Sanitasi Bersih Terjaga',
    },
    {
      nomor: '02',
      judul: 'Full Furnished Siap Huni',
      deskripsi:
        'Dilengkapi kasur empuk, bantal, dan lemari pakaian kokoh. Langsung siap ditempati sejak hari pertama.',
      highlight: 'Kasur, Bantal, Lemari',
    },
    {
      nomor: '03',
      judul: 'Lantai Granit Sejuk',
      deskripsi:
        'Seluruh lantai kamar dan area bersama menggunakan granit modern yang bersih, sejuk, dan mudah dibersihkan.',
      highlight: 'Bangunan Modern',
    },
    {
      nomor: '04',
      judul: 'Koneksi WiFi Bersama',
      deskripsi:
        'Akses internet nirkabel gratis untuk kelancaran tugas kuliah dan riset daring tanpa khawatir kuota habis.',
      highlight: 'Free WiFi Mahasiswi',
    },
    {
      nomor: '05',
      judul: 'CCTV 24 Jam & Penjaga Siaga',
      deskripsi:
        'Kamera pengawas aktif di titik akses bersama serta kehadiran penjaga kos untuk rasa aman maksimal.',
      highlight: 'Keamanan Lingkungan',
    },
    {
      nomor: '06',
      judul: 'Dapur Bersama & Ruang TV',
      deskripsi:
        'Fasilitas memasak mandiri yang praktis dan ruang TV komunal untuk bersosialisasi santai sesama mahasiswi.',
      highlight: 'Area Komunal',
    },
    {
      nomor: '07',
      judul: 'Parkiran Motor Beratap',
      deskripsi:
        'Kapasitas sekitar 10 motor di dalam pagar berkanopi yang terkunci aman saat jam malam tiba.',
      highlight: 'Parkir Gratis Aman',
    },
    {
      nomor: '08',
      judul: 'Pengelolaan Sampah Rutin',
      deskripsi:
        'Penanganan kebersihan lorong dan pengangkutan sampah rutin dikelola langsung oleh pihak kos.',
      highlight: 'Lingkungan Terawat',
    },
  ];

  const daftarFaq = [
    {
      tanya: 'Apakah Kos Putri Alhamra khusus putri?',
      jawab:
        'Ya, Kos Putri Alhamra adalah hunian yang dikhususkan bagi mahasiswi putri demi kenyamanan, privasi, dan ketenangan bersama.',
    },
    {
      tanya: 'Berapa biaya sewa per bulan dan sistem pembayarannya?',
      jawab:
        'Untuk masuk sampai 31 Desember 2026: Rp700.000 per bulan (Tipe Sendiri) dan Rp900.000 per bulan (Tipe Berdua). Mulai 1 Januari 2027: Rp800.000 dan Rp1.100.000 per bulan. Kamar ber-AC tarifnya berbeda, silakan tanyakan ke pengelola. Pembayaran di muka via transfer bank, jatuh tempo bulan berikutnya sehari sebelum tanggal masuk.',
    },
    {
      tanya: 'Apakah biaya sewa sudah termasuk listrik dan air?',
      jawab:
        'Biaya sewa sudah termasuk pemakaian air bersih. Untuk listrik menggunakan meteran token mandiri per kamar yang dibeli sendiri sesuai pemakaian.',
    },
    {
      tanya: 'Berapa total kamar dan ketersediaannya saat ini?',
      jawab:
        'Terdapat total 20 kamar (16 kamar Tipe Sendiri dan 4 kamar Tipe Berdua). Saat ini tersedia 1 kamar kosong yang siap disurvei dan dihuni.',
    },
    {
      tanya: 'Bagaimana ketentuan jam malam di kos ini?',
      jawab:
        'Pintu gerbang batas kos dikunci pukul 22.00 WIB pada hari biasa dan 22.30 WIB pada malam Minggu. Setiap penghuni memegang kunci kamarnya masing-masing.',
    },
    {
      tanya: 'Apakah tamu boleh berkunjung dan menginap?',
      jawab:
        'Tamu boleh berkunjung dengan sopan di ruang tamu bersama. Tamu menginap dibatasi jatah 2 kali dalam sebulan: keluarga maksimal 1 minggu dan teman sesama mahasiswi maksimal 2 hari.',
    },
    {
      tanya: 'Bolehkah membawa barang elektronik tambahan?',
      jawab:
        'Boleh. Kamu bebas membawa kulkas mini, dispenser, penanak nasi (rice cooker), atau setrika tanpa dikenakan biaya tambahan.',
    },
    {
      tanya: 'Bagaimana cara menjadwalkan survei kamar?',
      jawab:
        'Kamu bisa langsung menghubungi Pak Yusuf via WhatsApp untuk membuat janji temu, atau datang langsung ke Jl. Buraq dan menemui penjaga kos pada jam kerja.',
    },
  ];

  return (
    <div className="text-cokelat-tua antialiased selection:bg-kuning-mas/40 selection:text-marun">
      {/* ========================================================= */}
      {/* 1. HERO SECTION                                           */}
      {/* ========================================================= */}
      <section
        id="beranda"
        aria-label="Beranda Utama"
        className="relative bg-latar pt-16 pb-24 lg:pt-24 lg:pb-32 overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            {/* Kolom Teks Hero Kiri */}
            <div className="lg:col-span-7 space-y-8">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-marun tracking-tight leading-[1.1]">
                Hunian Kos Putri Nyaman di Kawasan Kampus Pekanbaru
              </h1>

              <p className="text-base sm:text-lg text-cokelat-tua/80 leading-relaxed max-w-2xl font-normal">
                Suasana tenang, aman, dan bersih untuk mahasiswi{' '}
                <strong className="text-marun font-semibold">UNRI</strong>,{' '}
                <strong className="text-marun font-semibold">STIFAR</strong>, dan{' '}
                <strong className="text-marun font-semibold">UIN Suska</strong>.
                Dilengkapi lantai granit sejuk, kamar mandi dalam, perabot lengkap, dan pengawasan CCTV 24 jam.
              </p>

              {/* Sorotan Fitur Utama */}
              <div className="flex flex-wrap items-center gap-y-2.5 gap-x-6 text-xs sm:text-sm font-medium text-cokelat-tua/85">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Kamar Mandi Dalam
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Free WiFi
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" /> CCTV 24 Jam
                </span>
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Air Termasuk Sewa
                </span>
              </div>

              {/* 1 Primary CTA Bersih (Tanpa duplikasi tombol WA melayang) */}
              <div className="flex flex-wrap items-center gap-6 pt-2">
                <a
                  href="#kamar"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-marun hover:bg-marun/90 text-permukaan font-bold text-sm sm:text-base shadow-lg shadow-marun/15 hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer"
                >
                  <span>Lihat Tipe Kamar & Tarif</span>
                  <ArrowRight className="w-4 h-4 text-kuning-mas" />
                </a>

                <a
                  href="#lokasi"
                  className="inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-marun hover:text-terakota underline underline-offset-8 decoration-marun/30 hover:decoration-terakota transition-colors cursor-pointer"
                >
                  <span>Cek Lokasi Kos</span>
                </a>

                <a
                  href={pesanWhatsApp(
                    'Halo Pak Yusuf, saya tertarik dengan informasi kamar di Kos Putri Alhamra. Apakah masih ada kamar yang tersedia untuk disurvei?'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-marun hover:text-terakota underline underline-offset-8 decoration-marun/30 hover:decoration-terakota transition-colors cursor-pointer"
                >
                  <span>Hubungi Pemilik</span>
                </a>
              </div>
            </div>

            {/* Kolom Kartu Ringkasan Hunian Kanan */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl p-7 sm:p-9 bg-permukaan shadow-xl shadow-marun/8 border border-garis space-y-6">
                <div className="flex items-center justify-between pb-5 border-b border-garis">
                  <span className="text-xs font-bold tracking-wider uppercase text-terakota">
                    Ringkasan Hunian
                  </span>
                  <span className="text-xs font-bold text-emerald-800">
                    1 Kamar Tersedia
                  </span>
                </div>

                <div>
                  <span className="text-xs text-cokelat-tua/65 font-medium">Tarif Sewa Bulanan</span>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl sm:text-4xl font-black text-marun tracking-tight">
                      Mulai {formatMataUang(700000)}
                    </span>
                    <span className="text-xs font-semibold text-cokelat-tua/70">/ bulan</span>
                  </div>
                  <p className="text-xs text-emerald-800 font-medium mt-1.5">
                    Sudah termasuk pemakaian air bersih
                  </p>
                </div>

                <div className="space-y-3.5 text-xs sm:text-sm text-cokelat-tua/85 pt-1">
                  <div className="flex items-center justify-between py-2 border-b border-garis/60">
                    <span className="text-cokelat-tua/70">Total Unit</span>
                    <span className="font-semibold text-marun">20 Kamar (16 Sendiri, 4 Berdua)</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-garis/60">
                    <span className="text-cokelat-tua/70">Jatuh Tempo</span>
                    <span className="font-semibold text-marun">Sehari sebelum tgl masuk</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-garis/60">
                    <span className="text-cokelat-tua/70">Jarak ke UNRI</span>
                    <span className="font-semibold text-marun">± 5 Menit Berkendara</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-cokelat-tua/70">Listrik Kamar</span>
                    <span className="font-semibold text-marun">Token Mandiri</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-garis flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-cokelat-tua/80 font-medium">
                    <MapPin className="w-4 h-4 text-terakota shrink-0" />
                    Jl. Buraq, Binawidya, Pekanbaru
                  </span>
                  <a
                    href={urlGoogleMaps}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-marun hover:text-terakota flex items-center gap-1 underline underline-offset-4 cursor-pointer"
                  >
                    <span>Google Maps</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 2. TIPE KAMAR & HARGA (KEDUA CARD SERAGAM)                */}
      {/* ========================================================= */}
      <section
        id="kamar"
        aria-label="Tipe Kamar dan Harga"
        className="bg-permukaan py-24 lg:py-32 border-y border-garis/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Pilihan Tipe Kamar & Tarif Sewa
            </h2>
            <p className="text-base text-cokelat-tua/75 leading-relaxed">
              Semua kamar dilengkapi lantai granit sejuk, ventilasi baik, dan kamar mandi dalam pribadi.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 max-w-5xl mx-auto">
            {daftarTipeKamar.map((kamar) => (
              <div
                key={kamar.id}
                className="rounded-3xl p-8 sm:p-10 bg-permukaan border border-garis shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between"
              >
                <div className="space-y-6">
                  <div className="text-xs font-semibold">
                    <span className="text-terakota uppercase tracking-wider">
                      {kamar.jumlahUnit}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-2xl sm:text-3xl font-black text-marun">
                      {kamar.nama}
                    </h3>
                    <p className="text-sm text-cokelat-tua/75 mt-2 leading-relaxed">
                      {kamar.deskripsi}
                    </p>
                  </div>

                  <div className="py-5 border-y border-garis">
                    <span className="text-xs text-cokelat-tua/65 font-medium">
                      Biaya Sewa Bulanan
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-4xl font-black text-marun">
                        {formatMataUang(kamar.harga)}
                      </span>
                      <span className="text-xs text-cokelat-tua/70 font-semibold">
                        / bulan (termasuk air)
                      </span>
                    </div>
                    <p className="text-[11px] text-cokelat-tua/65 mt-1">
                      Masuk mulai 1 Januari 2027: {formatMataUang(kamar.hargaBaru)} / bulan
                    </p>
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-terakota">
                      Fasilitas Dalam Kamar
                    </p>
                    <ul className="space-y-2.5 text-sm text-cokelat-tua/85">
                      {kamar.fasilitas.map((item, index) => (
                        <li key={index} className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-8 mt-8 border-t border-garis">
                  <a
                    href={pesanWhatsApp(kamar.pesanWa)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2.5 py-4 rounded-xl bg-marun hover:bg-marun/90 text-permukaan font-bold text-sm sm:text-base shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <MessageCircle className="w-5 h-5 text-kuning-mas" />
                    <span>{kamar.labelTombol}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 3. FASILITAS (INFOGRAFIS EDITORIAL BERNOMOR 01-08)        */}
      {/* ========================================================= */}
      <section
        id="fasilitas"
        aria-label="Fasilitas dan Keamanan"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-4 mb-20">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Fasilitas & Keamanan Hunian
            </h2>
            <p className="text-base text-cokelat-tua/75 leading-relaxed">
              Setiap sudut dirancang fungsional untuk menciptakan suasana tempat tinggal yang tenang, bersih, dan aman.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12">
            {daftarFasilitasEditorial.map((item) => (
              <div
                key={item.nomor}
                className="group relative pt-6 border-t-2 border-garis hover:border-marun transition-colors"
              >
                <span className="text-4xl sm:text-5xl font-black text-kuning-mas/40 tracking-tighter select-none block mb-2 font-mono group-hover:text-marun/25 transition-colors">
                  {item.nomor}
                </span>

                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-terakota tracking-wide uppercase block">
                    {item.highlight}
                  </span>
                  <h3 className="text-lg font-bold text-marun leading-snug">
                    {item.judul}
                  </h3>
                  <p className="text-sm text-cokelat-tua/75 leading-relaxed pt-1">
                    {item.deskripsi}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 4. GALERI BANGUNAN (ASYMMETRICAL EDITORIAL GRID)          */}
      {/* ========================================================= */}
      <section
        id="galeri"
        aria-label="Galeri Foto dan Bangunan"
        className="bg-permukaan py-24 lg:py-32 border-y border-garis/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Galeri Bangunan & Ruang
            </h2>
            <p className="text-base text-cokelat-tua/75 leading-relaxed">
              Gambaran penataan area depan, kamar tidur, sanitasi, dan fasilitas bersama penghuni.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Foto Utama Besar (Kiri - 7 Kolom) */}
            <div className="lg:col-span-7 rounded-3xl overflow-hidden relative group min-h-[380px] sm:min-h-[460px] bg-gradient-to-br from-marun/90 via-cokelat-tua to-marun flex flex-col justify-end p-8 text-white shadow-lg">
              <div className="absolute inset-0 bg-[radial-gradient(#E3BD67_1px,transparent_1px)] [background-size:16px_16px] opacity-15"></div>
              <div className="relative z-10 space-y-2">
                <Camera className="w-8 h-8 text-kuning-mas mb-1 group-hover:scale-105 transition-transform" />
                <span className="text-[11px] font-mono tracking-widest uppercase text-kuning-mas block">
                  01 / Fasad Bangunan
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Tampak Depan & Pagar Keamanan
                </h3>
                <p className="text-sm text-white/80 leading-relaxed max-w-md">
                  Fasad minimalis bernuansa marun dan emas, dilengkapi pagar keamanan ganda yang dikunci setiap jam malam.
                </p>
              </div>
            </div>

            {/* Grid Pendukung Sebelah Kanan (5 Kolom) */}
            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="rounded-3xl p-6 bg-latar border border-garis hover:border-marun/40 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between group">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-terakota uppercase">
                    02 / Kamar Tidur
                  </span>
                  <Bed className="w-5 h-5 text-marun group-hover:scale-105 transition-transform" />
                </div>
                <div className="mt-10 space-y-1">
                  <h4 className="font-bold text-base text-marun">Interior Kamar</h4>
                  <p className="text-xs text-cokelat-tua/75 leading-relaxed">
                    Lantai granit, kasur, bantal, dan lemari pakaian.
                  </p>
                </div>
              </div>

              <div className="rounded-3xl p-6 bg-latar border border-garis hover:border-marun/40 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between group">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-terakota uppercase">
                    03 / Sanitasi
                  </span>
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 group-hover:scale-105 transition-transform" />
                </div>
                <div className="mt-10 space-y-1">
                  <h4 className="font-bold text-base text-marun">Kamar Mandi Dalam</h4>
                  <p className="text-xs text-cokelat-tua/75 leading-relaxed">
                    Sanitasi higienis privat di setiap kamar.
                  </p>
                </div>
              </div>

              <div className="rounded-3xl p-6 bg-latar border border-garis hover:border-marun/40 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between group">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-terakota uppercase">
                    04 / Komunal
                  </span>
                  <Coffee className="w-5 h-5 text-amber-800 group-hover:scale-105 transition-transform" />
                </div>
                <div className="mt-10 space-y-1">
                  <h4 className="font-bold text-base text-marun">Dapur & Ruang TV</h4>
                  <p className="text-xs text-cokelat-tua/75 leading-relaxed">
                    Fasilitas memasak santai dan area berkumpul.
                  </p>
                </div>
              </div>

              <div className="rounded-3xl p-6 bg-latar border border-garis hover:border-marun/40 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between group">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-terakota uppercase">
                    05 / Parkir
                  </span>
                  <Car className="w-5 h-5 text-terakota group-hover:scale-105 transition-transform" />
                </div>
                <div className="mt-10 space-y-1">
                  <h4 className="font-bold text-base text-marun">Parkir Motor Beratap</h4>
                  <p className="text-xs text-cokelat-tua/75 leading-relaxed">
                    Kapasitas ~10 motor di dalam pagar aman.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. LOKASI & AKSES STRATEGIS                               */}
      {/* ========================================================= */}
      <section
        id="lokasi"
        aria-label="Lokasi dan Akses"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-7">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight leading-tight">
                Lokasi Tenang, Dekat Kampus Utama Pekanbaru
              </h2>
              <p className="text-base text-cokelat-tua/80 leading-relaxed">
                Beralamat di <strong>Jl. Buraq, Simpang Baru, Kec. Binawidya (Panam), Pekanbaru</strong>.
                Berada di lingkungan pemukiman yang tenang, namun dekat dengan tiga kampus utama serta fasilitas harian mahasiswi.
              </p>

              <div className="space-y-4 pt-2">
                <div className="flex items-start gap-4 pb-4 border-b border-garis">
                  <span className="text-sm font-mono font-bold text-marun w-14 shrink-0">± 5 mnt</span>
                  <div>
                    <h4 className="text-sm font-bold text-marun">Universitas Riau (UNRI) Kampus Bina Widya</h4>
                    <p className="text-xs text-cokelat-tua/70 mt-0.5">Akses cepat dan lancar tanpa hambatan macet.</p>
                  </div>
                </div>

                <div className="flex items-start gap-4 pb-4 border-b border-garis">
                  <span className="text-sm font-mono font-bold text-terakota w-14 shrink-0">± 7 mnt</span>
                  <div>
                    <h4 className="text-sm font-bold text-marun">UIN Sultan Syarif Kasim Riau (UIN Suska)</h4>
                    <p className="text-xs text-cokelat-tua/70 mt-0.5">Dekat dengan rute transportasi dan pusat kuliner.</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <span className="text-sm font-mono font-bold text-amber-800 w-14 shrink-0">± 8 mnt</span>
                  <div>
                    <h4 className="text-sm font-bold text-marun">Sekolah Tinggi Ilmu Farmasi Riau (STIFAR)</h4>
                    <p className="text-xs text-cokelat-tua/70 mt-0.5">Jarak dekat untuk efisiensi jadwal perkuliahan.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl p-6 sm:p-8 bg-permukaan shadow-xl shadow-marun/8 border border-garis space-y-6">
                <div>
                  <h3 className="font-bold text-base text-marun">Titik Peta Lokasi Kos</h3>
                  <p className="text-xs text-cokelat-tua/70 mt-0.5">
                    Jl. Buraq, Simpang Baru, Kec. Binawidya, Kota Pekanbaru, Riau 28292
                  </p>
                </div>

                <div className="aspect-video w-full rounded-2xl bg-latar border border-garis flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <MapPin className="w-10 h-10 text-marun" />
                  <div>
                    <p className="text-sm font-bold text-cokelat-tua">Kos Putri Alhamra Pekanbaru</p>
                    <p className="text-xs text-cokelat-tua/65 max-w-xs mt-1">
                      Buka koordinat lokasi langsung di Google Maps untuk panduan rute tercepat.
                    </p>
                  </div>
                  <a
                    href={urlGoogleMaps}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-marun hover:bg-marun/90 text-permukaan text-xs font-bold shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span>Buka Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 6. PERATURAN & KETENTUAN                                  */}
      {/* ========================================================= */}
      <section
        id="peraturan"
        aria-label="Peraturan dan Ketentuan Sewa"
        className="bg-permukaan py-24 lg:py-32 border-y border-garis/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Peraturan & Ketentuan Sewa
            </h2>
            <p className="text-base text-cokelat-tua/75 leading-relaxed">
              Diterapkan demi ketenangan istirahat, keselamatan mahasiswi, dan keharmonisan bersama.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">01 / Keamanan</span>
              <h3 className="text-lg font-bold text-marun">Jam Malam & Kunci</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Pintu pagar dikunci pukul <strong>22.00 WIB</strong> (hari biasa) dan <strong>22.30 WIB</strong> (malam Minggu). Setiap penghuni memegang kunci kamar masing-masing.
              </p>
            </div>

            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">02 / Kunjungan</span>
              <h3 className="text-lg font-bold text-marun">Aturan Tamu & Menginap</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Tamu berkunjung di ruang tamu. Jatah menginap <strong>2 kali sebulan</strong>: keluarga maksimal 1 minggu dan teman sesama mahasiswi maksimal 2 hari.
              </p>
            </div>

            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">03 / Ketertiban</span>
              <h3 className="text-lg font-bold text-marun">Larangan Merokok & Hewan</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Dilarang membawa <strong>hewan peliharaan</strong> dan dilarang <strong>merokok/vape</strong> di seluruh area kos demi udara bersih dan kenyamanan.
              </p>
            </div>

            <div className="space-y-3 pb-6 border-b-2 border-garis hover:border-marun transition-colors">
              <span className="text-xs font-mono font-bold text-terakota uppercase">04 / Fleksibilitas</span>
              <h3 className="text-lg font-bold text-marun">Elektronik Tambahan</h3>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Bebas membawa kulkas mini, dispenser, kompor, atau setrika <strong>tanpa biaya tambahan</strong> (listrik memakai token mandiri kamar).
              </p>
            </div>
          </div>

          <div className="mt-16 p-8 rounded-3xl bg-latar border border-garis grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
            <div>
              <h4 className="font-bold text-marun uppercase tracking-wider text-xs">Jatuh Tempo Sewa</h4>
              <p className="text-cokelat-tua/75 mt-1.5 leading-relaxed">
                Pembayaran sewa dilakukan di muka. Jatuh tempo bulan berikutnya adalah <strong>sehari sebelum tanggal masuk</strong>, via transfer bank.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-marun uppercase tracking-wider text-xs">Pemberitahuan Pindah</h4>
              <p className="text-cokelat-tua/75 mt-1.5 leading-relaxed">
                Mohon mengabari pengelola kos sekurang-kurangnya <strong>1 minggu sebelumnya</strong> saat masa sewa berakhir.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-marun uppercase tracking-wider text-xs">Durasi Sewa</h4>
              <p className="text-cokelat-tua/75 mt-1.5 leading-relaxed">
                Sistem sewa adalah <strong>bulanan</strong> (tidak melayani sewa harian).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 7. ALUR PEMESANAN (4 LANGKAH BERSIH)                      */}
      {/* ========================================================= */}
      <section
        id="cara-pesan"
        aria-label="Cara Pemesanan Kamar"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-4 mb-20">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Cara Memesan Kamar
            </h2>
            <p className="text-base text-cokelat-tua/75 leading-relaxed">
              Empat langkah sederhana mulai dari menanyakan kamar hingga serah terima kunci.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <span className="text-3xl font-black text-marun font-mono">01</span>
              <h4 className="font-bold text-base text-marun">Hubungi Pengelola</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Kirim pesan ke Pak Yusuf lewat tombol WhatsApp untuk menanyakan ketersediaan kamar.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-3xl font-black text-terakota font-mono">02</span>
              <h4 className="font-bold text-base text-marun">Survei Lokasi</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Datang ke Jl. Buraq dan lihat unit kamar secara langsung didampingi penjaga kos.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-3xl font-black text-kuning-mas font-mono">03</span>
              <h4 className="font-bold text-base text-marun">Pilih & Konfirmasi</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Tentukan tipe kamar (Sendiri atau Berdua) dan selesaikan pembayaran sewa bulan pertama.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-3xl font-black text-emerald-700 font-mono">04</span>
              <h4 className="font-bold text-base text-marun">Serah Terima Kunci</h4>
              <p className="text-sm text-cokelat-tua/75 leading-relaxed">
                Dapatkan kunci kamar dari penjaga kos dan kamar siap ditempati dengan nyaman.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 8. TESTIMONI (QUOTE BLOCKS ELEGAN)                        */}
      {/* ========================================================= */}
      <section
        aria-label="Ulasan Penghuni"
        className="bg-permukaan py-24 lg:py-32 border-y border-garis/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Ulasan Penghuni Kos
            </h2>
            <p className="text-base text-cokelat-tua/75">
              Dikutip dari ulasan publik Google Maps Kos Putri Alhamra Pekanbaru.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="relative rounded-3xl p-8 sm:p-9 bg-latar border border-garis flex flex-col justify-between overflow-hidden">
              <span className="absolute top-2 right-5 text-8xl font-serif text-kuning-mas/30 select-none pointer-events-none leading-none">
                “
              </span>
              <div className="relative z-10 space-y-4">
                <p className="text-base text-cokelat-tua/90 italic leading-relaxed">
                  "Tempat kost yang nyaman dan bersih."
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-garis relative z-10">
                <p className="text-sm font-bold text-marun">Yulia D*****</p>
                <p className="text-xs text-cokelat-tua/60">Ulasan Google Maps</p>
              </div>
            </div>

            <div className="relative rounded-3xl p-8 sm:p-9 bg-latar border border-garis flex flex-col justify-between overflow-hidden">
              <span className="absolute top-2 right-5 text-8xl font-serif text-kuning-mas/30 select-none pointer-events-none leading-none">
                “
              </span>
              <div className="relative z-10 space-y-4">
                <p className="text-base text-cokelat-tua/90 italic leading-relaxed">
                  "Tempatnya bagus dan bersih."
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-garis relative z-10">
                <p className="text-sm font-bold text-marun">Doni H*** G***</p>
                <p className="text-xs text-cokelat-tua/60">Ulasan Google Maps</p>
              </div>
            </div>

            <div className="relative rounded-3xl p-8 sm:p-9 bg-latar border border-garis flex flex-col justify-between overflow-hidden">
              <span className="absolute top-2 right-5 text-8xl font-serif text-kuning-mas/30 select-none pointer-events-none leading-none">
                “
              </span>
              <div className="relative z-10 space-y-4">
                <p className="text-base text-cokelat-tua/90 italic leading-relaxed">
                  "Kamarnya enak, fasilitas dan harga pas. Pemilik dan penjaganya ramah. Sayangnya parkir motor agak sesak kalau sedang ramai."
                </p>
              </div>
              <div className="pt-6 mt-6 border-t border-garis relative z-10">
                <p className="text-sm font-bold text-marun">Kim D****</p>
                <p className="text-xs text-cokelat-tua/60">Ulasan Google Maps</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 9. FAQ INTERAKTIF (CLEAN UNDERLINE ACCORDION)             */}
      {/* ========================================================= */}
      <section
        id="faq"
        aria-label="Tanya Jawab"
        className="bg-latar py-24 lg:py-32"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-4 mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-marun tracking-tight">
              Pertanyaan yang Sering Diajukan
            </h2>
            <p className="text-base text-cokelat-tua/75">
              Informasi lengkap seputar operasional, fasilitas, dan ketentuan hunian.
            </p>
          </div>

          <div className="divide-y divide-garis border-y border-garis">
            {daftarFaq.map((item, idx) => {
              const terbuka = faqTerbuka === idx;
              return (
                <div key={idx} className="py-1">
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="w-full flex items-center justify-between py-5 text-left text-base sm:text-lg font-bold text-marun hover:text-terakota transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-marun rounded-lg cursor-pointer"
                    aria-expanded={terbuka}
                  >
                    <span className="pr-6">{item.tanya}</span>
                    {terbuka ? (
                      <ChevronUp className="w-5 h-5 shrink-0 text-terakota" />
                    ) : (
                      <ChevronDown className="w-5 h-5 shrink-0 text-cokelat-tua/50" />
                    )}
                  </button>
                  {terbuka && (
                    <div className="pb-6 pt-1 text-sm text-cokelat-tua/80 leading-relaxed max-w-3xl">
                      {item.jawab}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;

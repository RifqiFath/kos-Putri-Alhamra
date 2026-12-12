const { prediksiLaporan, cekStatusAI, kirimNotifikasiKanal } = require('../../services/aiService');
const repo = require('./laporan.repository');

const STATUS_VALID = ['menunggu', 'diproses', 'selesai', 'ditolak', 'dibatalkan'];
const STATUS_TERKUNCI = ['selesai', 'ditolak', 'dibatalkan']; // sudah masuk riwayat
const PRIORITAS_VALID = ['rendah', 'sedang', 'tinggi', 'darurat'];
// Kategori yang disepakati tim (atap, plafon, dinding termasuk furnitur)
const KATEGORI_VALID = ['plumbing', 'listrik', 'furnitur', 'kebersihan', 'lainnya']; // 'lainnya' = Lain-lain (wifi, kunci, hama, dst.)

// Perubahan status yang boleh dilakukan penjaga
const TRANSISI_STATUS = {
  menunggu: ['diproses', 'selesai', 'ditolak'],
  diproses: ['diproses', 'selesai', 'ditolak'], // diproses -> diproses = memperbarui catatan
};

const URUTAN_KATEGORI = ['plumbing', 'listrik', 'furnitur', 'kebersihan', 'lainnya'];

// Buffer pending singkat (6 detik) untuk menggabungkan notifikasi teks + foto laporan menjadi 1 bubble chat tunggal
const PENDING_NOTIF_DELAY_MS = 6000;
const pendingNotifKanal = new Map(); // kunci ('darurat-<id>' | 'selesai-<id>') -> { payload, timer }

const adalahUrlFotoPublik = (url) => typeof url === 'string' && /^https?:\/\//i.test(url.trim());

const jadwalkanNotifKanal = (kunci, payload) => {
  const lama = pendingNotifKanal.get(kunci);
  if (lama) {
    clearTimeout(lama.timer);
    pendingNotifKanal.delete(kunci);
  }
  const timer = setTimeout(() => {
    pendingNotifKanal.delete(kunci);
    void kirimNotifikasiKanal(payload);
  }, PENDING_NOTIF_DELAY_MS);
  if (typeof timer.unref === 'function') timer.unref();
  pendingNotifKanal.set(kunci, { payload, timer });
};

const ambilDanBatalkanPendingNotif = (kunci) => {
  const entry = pendingNotifKanal.get(kunci);
  if (!entry) return null;
  clearTimeout(entry.timer);
  pendingNotifKanal.delete(kunci);
  return entry.payload;
};

// Galat bisnis terstruktur dengan kode status HTTP dan pesan yang aman dikembalikan ke klien
class GalatBisnis extends Error {
  // Inisialisasi objek error dengan kode status HTTP dan pesan kesalahan
  constructor(status, pesan) {
    super(pesan);
    this.status = status;
  }
}

// Gabungkan judul dan deskripsi menjadi satu teks untuk klasifikasi AI (dipakai pratinjau & simpan agar kena cache yang sama)
const teksLaporan = (judul, deskripsi) =>
  [judul, deskripsi].map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean).join('. ');

// Minta prediksi kategori dan prioritas laporan dari layanan AI berdasarkan judul & deskripsi
const prediksiKategori = async ({ judul, deskripsi }) => {
  const teks = teksLaporan(judul, deskripsi);
  if (teks.length < 10) {
    throw new GalatBisnis(400, 'Teks terlalu pendek untuk diklasifikasi');
  }

  const hasilAI = await prediksiLaporan(teks);
  if (!hasilAI) {
    throw new GalatBisnis(503, 'Layanan AI sedang tidak tersedia');
  }
  return hasilAI;
};

// Ambil daftar laporan; penghuni hanya melihat miliknya sendiri, sedangkan pemilik/penjaga melihat semua (dengan filter status opsional)
const daftarLaporan = async ({ user, status }) => {
  // Penghuni hanya boleh melihat laporannya sendiri
  const pelaporId = user.role === 'penghuni' ? user.akun_id : null;
  return repo.ambilDaftarLaporan(pelaporId, status || null);
};

// Ambil detail satu laporan beserta daftar foto dan riwayatnya; batasi akses penghuni hanya ke laporan miliknya
const detailLaporan = async ({ id, user }) => {
  const laporan = await repo.ambilSatu(repo.pool, id);
  if (!laporan) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
  if (user.role === 'penghuni' && laporan.pelapor_id !== user.akun_id) {
    throw new GalatBisnis(403, 'Kamu tidak punya akses ke laporan ini');
  }

  const [foto, riwayat] = await Promise.all([
    repo.ambilFotoLaporan(id),
    repo.ambilRiwayatLaporan(id),
  ]);
  return { ...laporan, foto, riwayat };
};

// Buat laporan kerusakan baru: jalankan klasifikasi AI, simpan laporan & riwayatnya dalam transaksi, lalu kirim notifikasi ke pemilik (dan penjaga jika darurat)
const buatLaporan = async ({ body, user }) => {
  const { judul, deskripsi, lokasi_detail, kategori, prioritas } = body;
  let { kamar_id } = body;

  if (!judul || judul.trim() === '') throw new GalatBisnis(400, 'Judul laporan wajib diisi');
  if (judul.length > 100) throw new GalatBisnis(400, 'Judul maksimal 100 karakter');
  if (prioritas && !PRIORITAS_VALID.includes(prioritas)) {
    throw new GalatBisnis(400, `Prioritas harus salah satu dari: ${PRIORITAS_VALID.join(', ')}`);
  }

  // Klasifikasi oleh model AI. Kalau layanan AI mati, pakai nilai dari frontend (simulasi)
  const hasilAI = await prediksiLaporan(teksLaporan(judul, deskripsi));
  const kategoriFinal = hasilAI ? hasilAI.kategori : (kategori ? String(kategori).toLowerCase() : null);
  const prioritasFinal = hasilAI?.prioritas || (prioritas ? String(prioritas).toLowerCase() : null);
  const perluDitinjau = hasilAI ? hasilAI.perlu_ditinjau : true;
  const confidenceFinal = hasilAI ? hasilAI.confidence : null;
  const versiFinal = hasilAI ? hasilAI.versi_model : 'simulasi-frontend';

  const laporanId = await repo.dalamTransaksi(async (client) => {
    // Kalau penghuni tidak mengisi kamar_id, pakai kamar yang sedang ia tempati
    if (!kamar_id && user.role === 'penghuni') {
      kamar_id = await repo.ambilKamarAktifPenghuni(client, user.akun_id);
    }

    const id = await repo.simpanLaporan(client, {
      pelaporId: user.akun_id,
      kamarId: kamar_id,
      judul: judul.trim(),
      deskripsi: deskripsi || null,
      lokasiDetail: lokasi_detail || null,
      kategori: kategoriFinal,
      prioritas: prioritasFinal,
      perluDitinjau,
    });

    if (hasilAI || kategoriFinal || prioritasFinal) {
      await repo.simpanRiwayatKlasifikasi(client, {
        laporanId: id,
        kategori: kategoriFinal,
        prioritas: prioritasFinal,
        confidence: confidenceFinal,
        versiModel: versiFinal,
      });
    }

    await repo.catatRiwayat(client, id, 'dibuat', user.akun_id);

    // Pemilik selalu diberi tahu. Laporan darurat atau urgensi tinggi juga langsung ke semua penjaga aktif.
    const darurat = prioritasFinal === 'darurat' || prioritasFinal === 'tinggi';
    const penerima = [...await repo.idPemilik(client), ...(darurat ? await repo.idPenjagaAktif(client) : [])];
    await repo.kirimNotifikasi(
      client,
      penerima.filter((akunId) => akunId !== user.akun_id),
      darurat ? 'Laporan DARURAT baru' : 'Laporan kerusakan baru',
      `#${id} ${judul.trim()} (${kategoriFinal || 'kategori belum jelas'}, ${prioritasFinal || '-'})`
        + (perluDitinjau ? ' · perlu ditinjau' : ''),
      id
    );

    return id;
  });

  const hasilLaporan = await repo.ambilSatu(repo.pool, laporanId);

  // Pemicu #1: Laporan darurat / urgensi tinggi dari website dijadwalkan singkat agar bisa bergabung dengan foto bila menyusul
  if (prioritasFinal === 'darurat' || prioritasFinal === 'tinggi') {
    const kamarLabel = hasilLaporan?.nomor_kamar ? `Kamar ${hasilLaporan.nomor_kamar}` : 'Area bersama';
    const katLabel = (kategoriFinal || 'lainnya').toUpperCase();
    const urgLabel = (prioritasFinal || 'tinggi').toUpperCase();
    const confStr = confidenceFinal !== null && Number.isFinite(confidenceFinal)
      ? ` (${Math.round(confidenceFinal * 100)}%)`
      : '';
    const barisPesan = [
      '• Sumber: Website',
      `• Kamar: ${kamarLabel}`,
      `• Kategori: ${katLabel}`,
      `• Urgensi: ${urgLabel}${confStr}`,
      `• Masalah: ${judul.trim()}`,
    ];
    if (hasilAI?.alasan) {
      barisPesan.push(`• Analisis AI: ${hasilAI.alasan}`);
    }
    barisPesan.push('', 'Mohon segera ditindaklanjuti bersama penjaga kos.');
    const payloadDarurat = {
      jenis: 'laporan_darurat',
      target: 'pemilik_dan_penjaga',
      judul: '🚨 ALERT DARURAT — Kos Putri Alhamra',
      pesan: barisPesan.join('\n'),
      tautanPath: '/pemilik/perbaikan',
      kunciDedup: `laporan-darurat-${laporanId}`,
    };
    jadwalkanNotifKanal(`darurat-${laporanId}`, payloadDarurat);
  }

  return hasilLaporan;
};

// Ubah status laporan oleh penjaga (diproses, selesai, atau ditolak), kelola data pekerjaan & pengeluaran biaya, catat riwayat, serta kirim notifikasi
const ubahStatusLaporan = async ({ id, body, user }) => {
  const { status, catatan, biaya_realisasi } = body;
  const alasan = typeof body.alasan === 'string' ? body.alasan.trim() : '';

  if (!['diproses', 'selesai', 'ditolak'].includes(status)) {
    throw new GalatBisnis(400, 'Status harus salah satu dari: diproses, selesai, ditolak');
  }
  if (status === 'ditolak' && alasan.length < 5) {
    throw new GalatBisnis(400, 'Alasan penolakan wajib diisi (minimal 5 karakter) supaya penghuni tahu alasannya');
  }
  if (alasan.length > 500) {
    throw new GalatBisnis(400, 'Alasan maksimal 500 karakter');
  }
  const biaya = biaya_realisasi ? Number(biaya_realisasi) : 0;
  if (Number.isNaN(biaya) || biaya < 0) {
    throw new GalatBisnis(400, 'Biaya perbaikan tidak valid');
  }

  let hanyaCatatan = false;

  await repo.dalamTransaksi(async (client) => {
    const lap = await repo.kunciLaporanDenganPekerjaan(client, id);
    if (!lap) throw new GalatBisnis(404, 'Laporan tidak ditemukan');

    if (STATUS_TERKUNCI.includes(lap.status)) {
      throw new GalatBisnis(400, `Laporan sudah ${lap.status} dan tersimpan di riwayat, tidak bisa diubah lagi`);
    }
    if (lap.penjaga_id && lap.penjaga_id !== user.akun_id) {
      throw new GalatBisnis(403, 'Laporan ini ditugaskan ke penjaga lain. Minta pemilik memindahkan tugasnya kalau perlu.');
    }
    if (!(TRANSISI_STATUS[lap.status] || []).includes(status)) {
      throw new GalatBisnis(400, `Status tidak bisa diubah dari ${lap.status} ke ${status}`);
    }

    // Begitu laporan mulai ditangani, kategori dianggap final -> tanda "perlu ditinjau" ikut dilepas
    await repo.perbaruiStatusDanLepasTinjauan(client, id, status);

    if (status === 'diproses' || status === 'selesai') {
      await repo.buatPekerjaanJikaBelum(client, id, user.akun_id, catatan || null);
      await repo.perbaruiPekerjaanMulai(client, id, catatan || null);
    }

    if (status === 'selesai') {
      const pekerjaan = await repo.selesaikanPekerjaan(client, id);
      if (biaya > 0) {
        await repo.catatPengeluaranPerbaikan(client, {
          pekerjaanId: pekerjaan.pekerjaan_id,
          keterangan: `Biaya perbaikan laporan #${id}`,
          jumlah: biaya,
          dicatatOleh: user.akun_id,
        });
      }
    }

    if (status === 'ditolak') {
      await repo.tutupPekerjaan(client, id);
    }

    hanyaCatatan = status === lap.status;
    if (!hanyaCatatan || catatan) {
      const isiCatatan = status === 'ditolak' ? alasan
        : [catatan, status === 'selesai' && biaya > 0 ? `Biaya Rp${biaya.toLocaleString('id-ID')}` : null]
          .filter(Boolean).join(' · ') || null;
      await repo.catatRiwayat(client, id, status, user.akun_id, isiCatatan);
    }

    if (!hanyaCatatan) {
      const pesanPelapor = {
        diproses: `Laporan "${lap.judul}" sedang ditangani penjaga.`,
        selesai: `Perbaikan "${lap.judul}" sudah selesai. Cek foto hasilnya di riwayat laporan.`,
        ditolak: `Laporan "${lap.judul}" ditolak. Alasan: ${alasan}`,
      }[status];
      const judulNotif = { diproses: 'Laporan sedang diproses', selesai: 'Perbaikan selesai', ditolak: 'Laporan ditolak' }[status];
      await repo.kirimNotifikasi(client, [lap.pelapor_id], judulNotif, pesanPelapor, id);
      if (status !== 'diproses') {
        await repo.kirimNotifikasi(
          client,
          await repo.idPemilik(client),
          judulNotif,
          `#${id} ${lap.judul}${status === 'ditolak' ? ` — alasan: ${alasan}` : ''}`,
          id
        );
      }
    }
  });

  const dataLaporan = await repo.ambilSatu(repo.pool, id);

  // Pemicu #2: Perbaikan selesai oleh penjaga dikirim langsung bersama foto bila sudah ada, atau dijadwalkan singkat menunggu foto hasil
  if (status === 'selesai' && !hanyaCatatan && dataLaporan) {
    const kamarLabel = dataLaporan.nomor_kamar ? `Kamar ${dataLaporan.nomor_kamar}` : 'Area bersama';
    const penjagaLabel = dataLaporan.nama_penjaga || user.nama || 'Penjaga';
    const biayaLabel = biaya > 0 ? `Rp${biaya.toLocaleString('id-ID')}` : 'Tidak ada biaya tambahan';
    const payloadSelesai = {
      jenis: 'umum',
      target: 'pemilik',
      judul: '✅ PERBAIKAN SELESAI — Kos Putri Alhamra',
      pesan: [
        `• Kamar: ${kamarLabel}`,
        `• Masalah: ${dataLaporan.judul}`,
        `• Penjaga: ${penjagaLabel}`,
        `• Biaya Realisasi: ${biayaLabel}`,
        '• Status: Menunggu pemeriksaan pemilik',
        '',
        'Silakan periksa foto hasil perbaikan dan konfirmasi penerimaan di website.',
      ].join('\n'),
      tautanPath: '/pemilik/perbaikan',
      kunciDedup: `laporan-selesai-${id}`,
    };
    if (adalahUrlFotoPublik(dataLaporan.foto_hasil_perbaikan)) {
      void kirimNotifikasiKanal({
        ...payloadSelesai,
        fotoUrl: dataLaporan.foto_hasil_perbaikan,
      });
    } else {
      jadwalkanNotifKanal(`selesai-${id}`, payloadSelesai);
    }
  }

  return {
    hanyaCatatan,
    status,
    data: dataLaporan,
  };
};

// Edit detail laporan (judul, deskripsi, lokasi) oleh pelapor selama status masih menunggu; jalankan ulang AI jika teks berubah dan belum dikoreksi manual
const editLaporan = async ({ id, body, user }) => {
  const judul = typeof body.judul === 'string' ? body.judul.trim() : undefined;

  if (judul !== undefined && (judul === '' || judul.length > 100)) {
    throw new GalatBisnis(400, 'Judul wajib diisi dan maksimal 100 karakter');
  }
  if (body.lokasi_detail !== undefined && String(body.lokasi_detail).length > 100) {
    throw new GalatBisnis(400, 'Lokasi maksimal 100 karakter');
  }

  let adaPerubahan = true;

  await repo.dalamTransaksi(async (client) => {
    const lama = await repo.kunciLaporanDenganPekerjaan(client, id);
    if (!lama) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
    if (lama.pelapor_id !== user.akun_id) {
      throw new GalatBisnis(403, 'Hanya pelapor yang bisa mengubah laporan ini');
    }
    if (lama.status !== 'menunggu') {
      throw new GalatBisnis(400, 'Laporan sudah ditangani, tidak bisa diubah lagi');
    }

    const baru = {
      judul: judul ?? lama.judul,
      deskripsi: body.deskripsi !== undefined ? (String(body.deskripsi).trim() || null) : lama.deskripsi,
      lokasi_detail: body.lokasi_detail !== undefined ? (String(body.lokasi_detail).trim() || null) : lama.lokasi_detail,
    };
    const berubah = Object.keys(baru).filter((k) => (baru[k] || null) !== (lama[k] || null));
    if (!berubah.length) {
      adaPerubahan = false;
      return;
    }

    let { kategori, prioritas } = lama;
    let perluDitinjau = lama.perlu_ditinjau;
    const teksBerubah = berubah.includes('judul') || berubah.includes('deskripsi');
    const sudahDikoreksi = await repo.cekSudahDikoreksi(client, id);
    if (teksBerubah && !sudahDikoreksi) {
      const hasilAI = await prediksiLaporan(teksLaporan(baru.judul, baru.deskripsi));
      if (hasilAI) {
        ({ kategori, prioritas } = hasilAI);
        perluDitinjau = hasilAI.perlu_ditinjau;
        await repo.simpanRiwayatKlasifikasi(client, {
          laporanId: id,
          kategori: hasilAI.kategori,
          prioritas: hasilAI.prioritas,
          confidence: hasilAI.confidence,
          versiModel: hasilAI.versi_model,
        });
      }
    }

    await repo.perbaruiDetailLaporan(client, {
      id,
      judul: baru.judul,
      deskripsi: baru.deskripsi,
      lokasiDetail: baru.lokasi_detail,
      kategori,
      prioritas,
      perluDitinjau,
    });

    const namaKolom = { judul: 'judul', deskripsi: 'deskripsi', lokasi_detail: 'lokasi' };
    await repo.catatRiwayat(
      client,
      id,
      'diedit',
      user.akun_id,
      `Mengubah ${berubah.map((k) => namaKolom[k]).join(', ')}`
    );
    if (lama.penjaga_id) {
      await repo.kirimNotifikasi(
        client,
        [lama.penjaga_id],
        'Laporan diperbarui pelapor',
        `#${id} ${baru.judul}: pelapor mengubah ${berubah.map((k) => namaKolom[k]).join(', ')}`,
        id
      );
    }
  });

  return {
    adaPerubahan,
    data: await repo.ambilSatu(repo.pool, id),
  };
};

// Batalkan laporan oleh pelapor selama status masih menunggu, hapus jadwal pekerjaan terkait, catat riwayat, dan beri tahu pemilik & penjaga
const batalkanLaporan = async ({ id, body, user }) => {
  const alasan = typeof body.alasan === 'string' ? body.alasan.trim().slice(0, 500) : '';

  await repo.dalamTransaksi(async (client) => {
    const lap = await repo.kunciLaporanDenganPekerjaan(client, id);
    if (!lap) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
    if (lap.pelapor_id !== user.akun_id) {
      throw new GalatBisnis(403, 'Hanya pelapor yang bisa membatalkan laporan ini');
    }
    if (lap.status !== 'menunggu') {
      throw new GalatBisnis(400, `Laporan sudah ${lap.status}, tidak bisa dibatalkan`);
    }

    await repo.batalkanLaporanDanHapusJadwal(client, id);
    await repo.catatRiwayat(client, id, 'dibatalkan', user.akun_id, alasan || null);
    await repo.kirimNotifikasi(
      client,
      [...await repo.idPemilik(client), lap.penjaga_id],
      'Laporan dibatalkan pelapor',
      `#${id} ${lap.judul}${alasan ? ` — ${alasan}` : ''}`,
      id
    );
  });

  return repo.ambilSatu(repo.pool, id);
};

// Koreksi kategori dan/atau prioritas laporan secara manual oleh pemilik atau penjaga sebelum laporan ditangani
const koreksiKategori = async ({ id, body, user }) => {
  const kategori = String(body.kategori || '').trim().toLowerCase();
  const prioritas = body.prioritas ? String(body.prioritas).trim().toLowerCase() : null;
  const catatan = typeof body.catatan === 'string' ? body.catatan.trim().slice(0, 300) : '';

  if (!KATEGORI_VALID.includes(kategori)) {
    throw new GalatBisnis(400, `Kategori harus salah satu dari: ${KATEGORI_VALID.join(', ')}`);
  }
  if (prioritas && !PRIORITAS_VALID.includes(prioritas)) {
    throw new GalatBisnis(400, `Prioritas harus salah satu dari: ${PRIORITAS_VALID.join(', ')}`);
  }

  let perubahan = '';
  await repo.dalamTransaksi(async (client) => {
    const lap = await repo.kunciLaporanKategori(client, id);
    if (!lap) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
    if (lap.status !== 'menunggu') {
      throw new GalatBisnis(400, 'Kategori hanya bisa dikoreksi sebelum laporan mulai ditangani (status menunggu)');
    }

    const prioritasBaru = prioritas || lap.prioritas;
    if (kategori === lap.kategori && prioritasBaru === lap.prioritas) {
      throw new GalatBisnis(400, 'Kategori dan prioritas tidak berubah');
    }

    await repo.perbaruiKategoriPrioritas(client, id, kategori, prioritasBaru);
    perubahan = [
      kategori !== lap.kategori ? `kategori ${lap.kategori || '-'} → ${kategori}` : null,
      prioritasBaru !== lap.prioritas ? `prioritas ${lap.prioritas || '-'} → ${prioritasBaru}` : null,
    ].filter(Boolean).join(', ');

    await repo.catatRiwayat(
      client,
      id,
      'kategori_dikoreksi',
      user.akun_id,
      catatan ? `${perubahan} (${catatan})` : perubahan
    );
  });

  return {
    perubahan,
    data: await repo.ambilSatu(repo.pool, id),
  };
};

// Konfirmasi bahwa hasil prediksi kategori & prioritas AI sudah benar sehingga tanda perlu_ditinjau dilepas
const konfirmasiKategori = async ({ id, body, user }) => {
  const catatan = typeof body.catatan === 'string' ? body.catatan.trim().slice(0, 300) : '';

  await repo.dalamTransaksi(async (client) => {
    const lap = await repo.kunciLaporanKategori(client, id);
    if (!lap) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
    if (lap.status !== 'menunggu') {
      throw new GalatBisnis(400, 'Laporan sudah mulai ditangani, kategorinya sudah final');
    }
    if (!lap.perlu_ditinjau) {
      throw new GalatBisnis(400, 'Laporan ini tidak sedang menunggu tinjauan');
    }
    if (!lap.kategori || !lap.prioritas) {
      throw new GalatBisnis(400, 'Kategori atau prioritas masih kosong. Pilih lewat tombol Koreksi Kategori.');
    }

    await repo.lepasTandaDitinjau(client, id);
    const isi = `Tebakan AI dikonfirmasi: ${lap.kategori}, ${lap.prioritas}`;
    await repo.catatRiwayat(client, id, 'ditinjau', user.akun_id, catatan ? `${isi} (${catatan})` : isi);
  });

  return repo.ambilSatu(repo.pool, id);
};

// Pemeriksaan hasil perbaikan oleh pemilik: terima hasil atau kembalikan ke penjaga untuk perbaikan ulang beserta notifikasi
const periksaHasil = async ({ id, body, user }) => {
  const { keputusan } = body;
  const catatan = typeof body.catatan === 'string' ? body.catatan.trim() : '';

  await repo.dalamTransaksi(async (client) => {
    const lap = await repo.kunciLaporanDenganPekerjaan(client, id);
    if (!lap) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
    if (lap.status !== 'selesai') {
      throw new GalatBisnis(400, 'Hasil hanya bisa diperiksa setelah penjaga menandai laporan selesai');
    }
    if (lap.hasil_diterima_pada) {
      throw new GalatBisnis(400, 'Hasil perbaikan ini sudah diterima sebelumnya');
    }

    if (keputusan === 'terima') {
      await repo.terimaHasilPerbaikan(client, id, user.akun_id);
      await repo.catatRiwayat(client, id, 'hasil_diterima', user.akun_id, catatan || null);
      await repo.kirimNotifikasi(
        client,
        [lap.penjaga_id],
        'Hasil perbaikan diterima',
        `Pemilik menerima hasil perbaikan "${lap.judul}".`,
        id
      );
      await repo.kirimNotifikasi(
        client,
        [lap.pelapor_id],
        'Perbaikan dikonfirmasi pemilik',
        `Hasil perbaikan "${lap.judul}" sudah diperiksa dan diterima pemilik.`,
        id
      );
    } else {
      await repo.kembalikanUntukPerbaikanUlang(client, id);
      await repo.catatRiwayat(client, id, 'perbaikan_ulang', user.akun_id, catatan);
      await repo.kirimNotifikasi(
        client,
        [lap.penjaga_id],
        'Perbaikan perlu diulang',
        `"${lap.judul}" belum sesuai. Catatan pemilik: ${catatan}`,
        id
      );
      await repo.kirimNotifikasi(
        client,
        [lap.pelapor_id],
        'Perbaikan dilanjutkan',
        `Pemilik meminta "${lap.judul}" diperbaiki ulang. Penjaga akan menindaklanjuti.`,
        id
      );
    }
  });

  return {
    keputusan,
    data: await repo.ambilSatu(repo.pool, id),
  };
};

// Hitung ringkasan statistik laporan (total, selesai, berjalan, ditutup, perlu ditinjau) keseluruhan dan per kategori dengan filter bulan opsional
const ringkasanLaporan = async (bulanParam) => {
  const bulan = bulanParam ? Number(bulanParam) : null;
  const rows = await repo.ambilRingkasanPerKategori(bulan);

  // Kembalikan indeks urutan kategori standar agar tampilan ringkasan konsisten
  const urut = (k) => {
    const i = URUTAN_KATEGORI.indexOf(k);
    return i === -1 ? 99 : i;
  };
  const perKategori = rows
    .map((r) => ({ ...r, rata_hari_selesai: r.rata_hari_selesai === null ? null : Number(r.rata_hari_selesai) }))
    .sort((a, b) => urut(a.kategori) - urut(b.kategori));
  // Jumlahkan nilai kolom numerik tertentu dari seluruh kategori
  const jumlah = (kunci) => perKategori.reduce((a, r) => a + r[kunci], 0);

  return {
    periode_bulan: bulan,
    total: jumlah('total'),
    selesai: jumlah('selesai'),
    berjalan: jumlah('berjalan'),
    ditutup: jumlah('ditutup'),
    perlu_ditinjau: jumlah('perlu_ditinjau'),
    per_kategori: perKategori,
  };
};

// Ambil daftar penjaga aktif beserta jumlah tugas perbaikan yang sedang ditangani
const daftarPenjaga = async () => repo.ambilDaftarPenjaga();

// Tugaskan atau pindahkan penanganan laporan ke penjaga aktif tertentu oleh pemilik dan kirim notifikasi terkait
const tugaskanPenjaga = async ({ id, body, user }) => {
  const penjagaId = Number(body.penjaga_id);
  if (!penjagaId) throw new GalatBisnis(400, 'Pilih penjaga yang akan ditugaskan');

  let pesan = '';
  await repo.dalamTransaksi(async (client) => {
    const penjaga = await repo.ambilPenjagaAktifById(client, penjagaId);
    if (!penjaga) throw new GalatBisnis(400, 'Penjaga tidak ditemukan atau tidak aktif');

    const lap = await repo.kunciLaporanDasar(client, id);
    if (!lap) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
    if (STATUS_TERKUNCI.includes(lap.status)) {
      throw new GalatBisnis(400, `Laporan sudah ${lap.status}, tidak bisa ditugaskan lagi`);
    }

    const lama = await repo.ambilPenjagaDitugaskan(client, id);
    if (lama && lama.penjaga_id === penjagaId) {
      throw new GalatBisnis(400, `Laporan sudah ditugaskan ke ${penjaga.nama}`);
    }
    if (lama) {
      await repo.gantiPenjagaPekerjaan(client, id, penjagaId);
    } else {
      await repo.buatPekerjaanDijadwalkan(client, id, penjagaId);
    }

    const nama = penjaga.nama;
    await repo.catatRiwayat(
      client,
      id,
      'ditugaskan',
      user.akun_id,
      lama ? `Dipindahkan dari ${lama.nama} ke ${nama}` : `Ditugaskan ke ${nama}`
    );

    await repo.kirimNotifikasi(
      client,
      [penjagaId],
      'Tugas perbaikan baru',
      `Kamu ditugaskan menangani laporan #${id}: ${lap.judul}`,
      id,
      'pekerjaan'
    );
    if (lama) {
      await repo.kirimNotifikasi(
        client,
        [lama.penjaga_id],
        'Tugas dipindahkan',
        `Laporan #${id} ${lap.judul} dipindahkan ke ${nama}`,
        id,
        'pekerjaan'
      );
    }
    await repo.kirimNotifikasi(
      client,
      [lap.pelapor_id],
      'Laporan sudah ditugaskan',
      `Laporan "${lap.judul}" akan ditangani oleh ${nama}.`,
      id
    );

    pesan = lama ? `Tugas dipindahkan ke ${nama}` : `Laporan ditugaskan ke ${nama}`;
  });

  return {
    pesan,
    data: await repo.ambilSatu(repo.pool, id),
  };
};

// Unggah foto laporan (kerusakan, proses, atau hasil_perbaikan) ke Supabase Storage dan simpan metadatanya ke database sesuai hak akses role
const unggahFoto = async ({ id, body, file, user }) => {
  const jenis = body.jenis || 'kerusakan';
  if (!['kerusakan', 'proses', 'hasil_perbaikan'].includes(jenis)) {
    throw new GalatBisnis(400, "Jenis foto harus 'kerusakan', 'proses', atau 'hasil_perbaikan'");
  }
  if (!file) {
    throw new GalatBisnis(400, 'Foto wajib dilampirkan (field: foto)');
  }

  const laporan = await repo.ambilLaporanUntukFoto(id);
  if (!laporan) throw new GalatBisnis(404, 'Laporan tidak ditemukan');
  if (['ditolak', 'dibatalkan'].includes(laporan.status)) {
    throw new GalatBisnis(400, `Laporan sudah ${laporan.status}`);
  }

  if (user.role === 'penghuni') {
    if (laporan.pelapor_id !== user.akun_id) {
      throw new GalatBisnis(403, 'Kamu tidak punya akses ke laporan ini');
    }
    if (jenis !== 'kerusakan') {
      throw new GalatBisnis(403, 'Foto pengerjaan & hasil perbaikan hanya untuk penjaga');
    }
  }

  const fotoPekerjaan = jenis === 'proses' || jenis === 'hasil_perbaikan';
  if (user.role === 'penjaga' && fotoPekerjaan && laporan.penjaga_id && laporan.penjaga_id !== user.akun_id) {
    throw new GalatBisnis(403, 'Laporan ini ditugaskan ke penjaga lain');
  }
  if (fotoPekerjaan && !laporan.pekerjaan_id) {
    throw new GalatBisnis(400, 'Ubah status laporan ke diproses dulu sebelum mengunggah foto pengerjaan');
  }

  const ekstensi = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.mimetype];
  const path = `laporan/${id}/${jenis}-${Date.now()}.${ekstensi}`;

  const { error: galatUpload, publicUrl } = await repo.unggahFotoStorage(path, file.buffer, file.mimetype);
  if (galatUpload) {
    console.error('Upload Supabase gagal:', galatUpload.message);
    throw new GalatBisnis(502, 'Gagal mengunggah foto ke penyimpanan');
  }

  const savedFoto = await repo.simpanFotoDb({
    laporanId: id,
    pekerjaanId: fotoPekerjaan ? laporan.pekerjaan_id : null,
    url: publicUrl,
    jenis,
  });

  // Gabungkan foto ke notifikasi pending (1 chat tunggal) atau kirim fallback foto susulan secara fire-and-forget
  if (adalahUrlFotoPublik(publicUrl) && (jenis === 'kerusakan' || jenis === 'hasil_perbaikan')) {
    const pendingPayload = jenis === 'kerusakan'
      ? ambilDanBatalkanPendingNotif(`darurat-${id}`)
      : ambilDanBatalkanPendingNotif(`selesai-${id}`);

    void (async () => {
      try {
        if (pendingPayload) {
          await kirimNotifikasiKanal({ ...pendingPayload, fotoUrl: publicUrl });
          return;
        }

        const detail = await repo.ambilSatu(repo.pool, id);
        if (!detail) return;
        const kamarLabel = detail.nomor_kamar ? `Kamar ${detail.nomor_kamar}` : 'Area bersama';

        if (jenis === 'kerusakan' && ['tinggi', 'darurat'].includes(detail.prioritas)) {
          await kirimNotifikasiKanal({
            jenis: 'laporan_darurat',
            target: 'pemilik_dan_penjaga',
            judul: '📸 FOTO KERUSAKAN DARURAT — Kos Putri Alhamra',
            pesan: [
              `• Laporan: #${id} — ${detail.judul}`,
              `• Kamar: ${kamarLabel}`,
              `• Kategori / Urgensi: ${(detail.kategori || 'lainnya').toUpperCase()} / ${String(detail.prioritas).toUpperCase()}`,
              '',
              'Foto kondisi awal dilampirkan oleh penghuni.',
            ].join('\n'),
            fotoUrl: publicUrl,
            tautanPath: '/pemilik/perbaikan',
            kunciDedup: `foto-darurat-${id}-${savedFoto?.foto_id ?? Date.now()}`,
          });
        } else if (jenis === 'hasil_perbaikan') {
          const penjagaLabel = detail.nama_penjaga || user.nama || 'Penjaga';
          await kirimNotifikasiKanal({
            jenis: 'umum',
            target: 'pemilik',
            judul: '📸 FOTO HASIL PERBAIKAN — Kos Putri Alhamra',
            pesan: [
              `• Laporan: #${id} — ${detail.judul}`,
              `• Kamar: ${kamarLabel}`,
              `• Penjaga: ${penjagaLabel}`,
              '',
              'Foto hasil perbaikan telah diunggah penjaga dan siap diperiksa pemilik.',
            ].join('\n'),
            fotoUrl: publicUrl,
            tautanPath: '/pemilik/perbaikan',
            kunciDedup: `foto-selesai-${id}-${savedFoto?.foto_id ?? Date.now()}`,
          });
        }
      } catch (err) {
        console.warn('Gagal mengirim notifikasi lampiran foto laporan:', err.message);
      }
    })();
  }

  return savedFoto;
};

// Periksa status ketersediaan dan konfigurasi layanan AI
const statusAI = async () => cekStatusAI();

module.exports = {
  GalatBisnis,
  KATEGORI_VALID,
  STATUS_VALID,
  prediksiKategori,
  daftarLaporan,
  detailLaporan,
  buatLaporan,
  ubahStatusLaporan,
  editLaporan,
  batalkanLaporan,
  koreksiKategori,
  konfirmasiKategori,
  periksaHasil,
  ringkasanLaporan,
  daftarPenjaga,
  tugaskanPenjaga,
  unggahFoto,
  statusAI,
};

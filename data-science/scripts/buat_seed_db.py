"""
Mengubah data DUMMY (data_clean/ + teks laporan) menjadi tabel yang cocok dengan skema database tim FS.
SEMUA DATA DUMMY. Tidak ada data pribadi asli. Password TIDAK berisi kata sandi asli.

Jalankan (PowerShell, dari folder proyek):
  python buat_seed_db.py
Variabel opsional (environment): DATA_DIR, TEKS_LAPORAN, OUT_DIR, PASSWORD_HASH

Hasil (folder db_seed/):
  CSV per tabel (nama kolom = nama kolom di database), seed.sql (INSERT ... OVERRIDING SYSTEM VALUE),
  dataset_prediksi_perpanjangan.csv (untuk AE), hunian_aktif_fitur.csv (fitur penghuni aktif untuk skor risiko).
"""
import os, numpy as np, pandas as pd
rng = np.random.default_rng(2026)
D = os.environ.get("DATA_DIR", "data_clean")
TX = os.environ.get("TEKS_LAPORAN", "data_ai/laporan_dummy_gabungan.csv")
OUT = os.environ.get("OUT_DIR", "db_seed")
PWD = os.environ.get("PASSWORD_HASH", "GANTI_DENGAN_HASH_DARI_BACKEND")
SNAP = pd.Timestamp("2026-11-27")
os.makedirs(OUT, exist_ok=True)
TANGGAL_HARGA_BARU = pd.Timestamp("2027-01-01")   # harga baru khusus penghuni baru sejak 1 Januari 2027 (dari pemilik)
HARGA_BARU = {"NonAC": 800_000, "NonAC Berdua": 1_100_000, "AC Berdua": 1_500_000}; HARGA_TAMBAH_AC = 1_300_000
def jatuh_tempo(masuk, j, k):
    if j == 0: return masuk
    m = masuk + pd.DateOffset(months=j * k); first = pd.Timestamp(year=m.year, month=m.month, day=1); d = masuk.day - 1
    return first - pd.Timedelta(days=1) if d == 0 else first + pd.Timedelta(days=min(d, first.days_in_month) - 1)
def label_periode(masuk, j, k):
    s_ = masuk + pd.DateOffset(months=j * k)
    return f"{s_:%Y-%m}" if k == 1 else f"{s_:%Y-%m} s/d {s_ + pd.DateOffset(months=k - 1):%Y-%m}"
ts = lambda d, h=9: f"{pd.Timestamp(d):%Y-%m-%d} {h:02d}:00:00+07"
dt = lambda d: f"{pd.Timestamp(d):%Y-%m-%d}"

kamar0 = pd.read_csv(f"{D}/kamar_dummy.csv").sort_values("kamar_id").reset_index(drop=True)
hun0 = pd.read_csv(f"{D}/hunian_dummy.csv", parse_dates=["tanggal_masuk", "tanggal_evaluasi", "tanggal_kontrak_berakhir"])
pay0 = pd.read_csv(f"{D}/pembayaran_dummy.csv", parse_dates=["tanggal_jatuh_tempo", "tanggal_bayar"])
lap0 = pd.read_csv(f"{D}/laporan_operasional_dummy.csv", parse_dates=["tanggal_lapor", "tanggal_selesai"])
png0 = pd.read_csv(f"{D}/pengeluaran_dummy.csv", parse_dates=["tanggal"])
teks = pd.read_csv(TX)
kid = {k: i + 1 for i, k in enumerate(kamar0.kamar_id)}

# ---------- info per penghuni (diturunkan dari data yang sudah ada) ----------
pids = sorted(pay0.penghuni_id.unique()); pen = {p: i + 1 for i, p in enumerate(pids)}
info = {}
for p, g in pay0.groupby("penghuni_id"):
    h = hun0[hun0.penghuni_id == p].sort_values("tanggal_evaluasi")
    masuk = g.tanggal_jatuh_tempo.min()
    if len(h): assert masuk == h.tanggal_masuk.iloc[0]
    left = len(h) > 0 and h.label_perpanjangan.iloc[-1] == "tidak"
    c = len(h) if left else int((h.label_perpanjangan == "ya").sum()) + 1
    info[p] = dict(masuk=masuk, kamar=g.kamar_id.iloc[0], aktif=not left, c=c,
                   keluar=h.tanggal_kontrak_berakhir.iloc[-1] if left else None,
                   end=None if left else masuk + pd.DateOffset(months=6 * c),
                   harga=int(g.harga_bulanan.iloc[0]), k=int(g.jumlah_bulan.iloc[0]))
aktif = [p for p in pids if info[p]["aktif"]]
assert len({info[p]["kamar"] for p in aktif}) == len(aktif), "satu kamar dihuni dua penghuni aktif"

# ---------- akun ----------
PEMILIK, PENJAGA = 1, [2]   # UMKM hanya punya satu penjaga; akun id 3 sengaja kosong
rows = [dict(akun_id=1, username="pemilik@example.com", password=PWD, nama="Pemilik (dummy)", no_hp="08000000001", role="pemilik", is_active=True, created_at=ts("2021-01-01"), updated_at=ts("2021-01-01"))]
for i, a in enumerate(PENJAGA, 1):
    rows.append(dict(akun_id=a, username=f"penjaga{i}@example.com", password=PWD, nama=f"Penjaga {i} (dummy)", no_hp=f"0800000010{i}", role="penjaga", is_active=True, created_at=ts("2021-01-01"), updated_at=ts("2021-01-01")))
for p in pids:
    n = pen[p]; r = info[p]
    rows.append(dict(akun_id=3 + n, username=f"penghuni{n:03d}@example.com", password=PWD, nama=f"Penghuni {n:03d} (dummy)", no_hp=f"0800{n:07d}", role="penghuni",
                     is_active=r["aktif"], created_at=ts(r["masuk"] - pd.Timedelta(days=1)), updated_at=ts(r["keluar"] if r["keluar"] is not None else SNAP)))
akun = pd.DataFrame(rows); akun_of = {p: 3 + pen[p] for p in pids}

# ---------- penghuni ----------
INST = ["UNRI", "UIN Suska Riau", "STIFAR", "Lainnya"]
KAB = ["Kampar", "Rokan Hulu", "Siak", "Pelalawan", "Kuantan Singingi", "Bengkalis", "Indragiri Hulu", "Dumai"]
penghuni = pd.DataFrame([dict(penghuni_id=pen[p], akun_id=akun_of[p], asal_instansi=rng.choice(INST, p=[.4, .3, .15, .15]),
                              alamat_asal=f"Kab. {rng.choice(KAB)}, Riau (dummy)", kontak_darurat_nama=f"Wali penghuni {pen[p]:03d} (dummy)",
                              kontak_darurat_hp=f"0801{pen[p]:07d}", created_at=ts(info[p]["masuk"] - pd.Timedelta(days=1)), updated_at=ts(info[p]["masuk"] - pd.Timedelta(days=1))) for p in pids])

# ---------- kamar ----------
penghuni_kamar_aktif = {info[p]["kamar"] for p in aktif}
kosong = [k for k in kamar0.kamar_id if k not in penghuni_kamar_aktif]
perbaikan = set()
fas = lambda t: ("AC, " if t.startswith("AC") else "Kipas angin, ") + "kasur, lemari, meja belajar, kamar mandi dalam" + (", kasur untuk 2 orang" if "Berdua" in t else "")
kamar = pd.DataFrame([dict(kamar_id=kid[r.kamar_id], nomor_kamar=r.kamar_id, tipe=r.tipe_kamar, harga_bulanan=int(r.harga_sewa), fasilitas=fas(r.tipe_kamar),
                           status="terisi" if r.kamar_id in penghuni_kamar_aktif else ("perbaikan" if r.kamar_id in perbaikan else "kosong"),
                           created_at=ts("2021-01-01"), updated_at=ts(SNAP), lantai=1 if kid[r.kamar_id] <= 10 else 2) for r in kamar0.itertuples()])

# ---------- hunian (satu baris per penghuni) ----------
hunian = pd.DataFrame([dict(hunian_id=pen[p], penghuni_id=pen[p], kamar_id=kid[info[p]["kamar"]], tanggal_masuk=dt(info[p]["masuk"]),
                            tanggal_keluar=dt(info[p]["keluar"]) if info[p]["keluar"] is not None else None,
                            status="aktif" if info[p]["aktif"] else "selesai", created_at=ts(info[p]["masuk"])) for p in pids])

# ---------- tagihan + pembayaran ----------
pay0 = pay0.sort_values(["tanggal_jatuh_tempo", "transaksi_id"]).reset_index(drop=True)
tg, pb = [], []
METODE = ["transfer", "qris", "tunai"]
def add_pay(tid, jumlah, tb, status, oleh, alasan=None):
    m = "transfer"; pid_ = len(pb) + 1
    pb.append(dict(pembayaran_id=pid_, tagihan_id=tid, jumlah=jumlah, tanggal_bayar=dt(tb), metode=m,
                   bukti_bayar=None if m == "tunai" else f"dummy/bukti/bayar_{pid_:05d}.jpg", status=status, diverifikasi_oleh=oleh,
                   created_at=ts(tb, 10), catatan=None, alasan_penolakan=alasan,
                   diverifikasi_pada=ts(pd.Timestamp(tb) + pd.Timedelta(days=1)) if status != "menunggu_verifikasi" else None))
for r in pay0.itertuples():
    tid = len(tg) + 1; hid = pen[r.penghuni_id]
    tg.append(dict(tagihan_id=tid, hunian_id=hid, periode=r.periode, jumlah=int(r.nominal), jatuh_tempo=dt(r.tanggal_jatuh_tempo),
                   status="lunas", created_at=ts(r.tanggal_jatuh_tempo - pd.Timedelta(days=7)), updated_at=ts(r.tanggal_bayar, 10), _p=r.penghuni_id))
    if r.status == "ditolak":
        add_pay(tid, int(r.nominal), r.tanggal_bayar - pd.Timedelta(days=1), "ditolak", PEMILIK, rng.choice(["Bukti transfer tidak terbaca", "Nominal tidak sesuai tagihan"]))
    add_pay(tid, int(r.nominal), r.tanggal_bayar, "diterima", PEMILIK)
# kondisi berjalan untuk penghuni aktif: terlambat, menunggu verifikasi, sebagian
last = {}
for i, t in enumerate(tg): last[t["_p"]] = i
order = list(rng.permutation(aktif))
def rebuild(i, kind):
    t = tg[i]; tid = t["tagihan_id"]
    global pb
    pb = [x for x in pb if x["tagihan_id"] != tid]
    due = pd.Timestamp(t["jatuh_tempo"])
    if kind == "terlambat": t["status"] = "terlambat"; t["updated_at"] = ts(SNAP)
    elif kind == "menunggu": t["status"] = "belum_bayar"; add_pay(tid, t["jumlah"], min(SNAP, due + pd.Timedelta(days=int(rng.integers(0, 3)))), "menunggu_verifikasi", None)
    elif kind == "sebagian": t["status"] = "sebagian"; add_pay(tid, t["jumlah"] // 2, min(SNAP, due + pd.Timedelta(days=1)), "diterima", PEMILIK)
for kind, n in [("terlambat", 3), ("menunggu", 3), ("sebagian", 1)]:
    for _ in range(min(n, len(order))): rebuild(last[order.pop()], kind)
# tagihan bulan berikutnya (belum jatuh tempo) untuk semua penghuni aktif
for p in aktif:
    j = int((pay0.penghuni_id == p).sum()); k = info[p]["k"]; nxt = jatuh_tempo(info[p]["masuk"], j, k)
    assert nxt > SNAP
    tg.append(dict(tagihan_id=len(tg) + 1, hunian_id=pen[p], periode=label_periode(info[p]["masuk"], j, k), jumlah=k * info[p]["harga"], jatuh_tempo=dt(nxt), status="belum_bayar",
                   created_at=ts(SNAP), updated_at=ts(SNAP), _p=p))
tagihan = pd.DataFrame(tg).drop(columns="_p"); pembayaran = pd.DataFrame(pb)
pembayaran["pembayaran_id"] = range(1, len(pembayaran) + 1); pembayaran["diverifikasi_oleh"] = pembayaran.diverifikasi_oleh.astype("Int64")

# ---------- laporan + pekerjaan ----------
KATMAP = {"internet": "lainnya"}
bank = {k: g.teks.tolist() for k, g in teks.groupby(["kategori", "urgensi"])}
LOK = {"air": ["Kamar mandi", "Kamar mandi", "Dapur bersama"], "listrik": ["Dalam kamar", "Dalam kamar", "Lorong"], "furnitur": ["Dalam kamar"],
       "kebersihan": ["Area bersama", "Kamar mandi", "Lorong"], "lainnya": ["Area kos", "Halaman", "Parkiran"]}
judul = lambda s: (s if len(s.split()) <= 5 else " ".join(s.split()[:5]) + "...")
L = []
for r in lap0.itertuples():
    k = KATMAP.get(r.kategori, r.kategori); d = rng.choice(bank[(k, r.urgensi)])
    L.append(dict(o_tgl=r.tanggal_lapor, pelapor_id=akun_of[r.penghuni_id], kamar_id=kid[r.kamar_id], judul=judul(d), deskripsi=d, lokasi_detail=rng.choice(LOK[k]),
                  kategori=k, prioritas=r.urgensi, status="selesai" if pd.notna(r.tanggal_selesai) else "diproses", created_at=ts(r.tanggal_lapor), updated_at=ts(r.tanggal_selesai, 15) if pd.notna(r.tanggal_selesai) else ts(SNAP, 15),
                  _mulai=r.tanggal_lapor + pd.Timedelta(days=int(rng.integers(0, min(1, (r.tanggal_selesai - r.tanggal_lapor).days) + 1))) if pd.notna(r.tanggal_selesai) else r.tanggal_lapor + pd.Timedelta(days=1),
                  _selesai=r.tanggal_selesai if pd.notna(r.tanggal_selesai) else None, _pk="selesai" if pd.notna(r.tanggal_selesai) else "dikerjakan"))
for p, st in zip(rng.permutation(aktif)[:18], ["menunggu"] * 7 + ["diproses"] * 9 + ["ditolak"] * 2):
    row = teks.iloc[int(rng.integers(len(teks)))]; tgl = SNAP - pd.Timedelta(days=int(rng.integers(0, 15)))
    pk = None if st in ("menunggu", "ditolak") else ("dikerjakan" if rng.random() < .55 else "dijadwalkan")
    L.append(dict(o_tgl=tgl, pelapor_id=akun_of[p], kamar_id=kid[info[p]["kamar"]], judul=judul(row.teks), deskripsi=row.teks, lokasi_detail=rng.choice(LOK[row.kategori]),
                  kategori=row.kategori, prioritas=row.urgensi, status=st, created_at=ts(tgl), updated_at=ts(SNAP, 15),
                  _mulai=(tgl + pd.Timedelta(days=1)) if pk else None, _selesai=None, _pk=pk))
L.sort(key=lambda x: (x["o_tgl"], x["deskripsi"]))
pk_rows = []
for i, x in enumerate(L, 1):
    x["laporan_id"] = i
    if x["_pk"]:
        mulai = x["_mulai"]
        if x["_pk"] == "dijadwalkan": mulai = SNAP + pd.Timedelta(days=int(rng.integers(1, 4)))
        pk_rows.append(dict(pekerjaan_id=len(pk_rows) + 1, laporan_id=i, penjaga_id=int(PENJAGA[int(rng.integers(0, 2)) % len(PENJAGA)]),
                            catatan={"selesai": "Perbaikan selesai (dummy)", "dikerjakan": "Sedang dikerjakan (dummy)", "dijadwalkan": "Dijadwalkan (dummy)"}[x["_pk"]],
                            status=x["_pk"], tanggal_mulai=dt(mulai), tanggal_selesai=dt(x["_selesai"]) if x["_selesai"] is not None else None,
                            created_at=x["created_at"], updated_at=x["updated_at"]))
cols = ["laporan_id", "pelapor_id", "kamar_id", "judul", "deskripsi", "lokasi_detail", "kategori", "prioritas", "status", "created_at", "updated_at"]
laporan = pd.DataFrame(L)[cols]; pekerjaan = pd.DataFrame(pk_rows)

# ---------- pengeluaran (operasional bulanan, tidak terkait pekerjaan -> pekerjaan_id NULL) ----------
# kategori disesuaikan dengan validasi backend: listrik_air, gaji_staff, perbaikan, kebersihan, lain_lain
KAT_BACKEND = {"listrik": "listrik_air", "air": "listrik_air", "gaji penjaga": "gaji_staff", "internet": "lain_lain"}
png0["kategori"] = png0.kategori.replace(KAT_BACKEND)
png0 = png0.groupby(["tanggal", "kategori"], as_index=False).agg(nominal=("nominal", "sum")).sort_values(["tanggal", "kategori"]).reset_index(drop=True)
pengeluaran = pd.DataFrame(dict(pengeluaran_id=range(1, len(png0) + 1), pekerjaan_id=pd.array([None] * len(png0), dtype="Int64"), kategori=png0.kategori,
                                keterangan=png0.kategori + " bulanan (data dummy)", jumlah=png0.nominal.astype(int), tanggal=png0.tanggal.map(dt),
                                dicatat_oleh=PEMILIK, created_at=png0.tanggal.map(ts)))

# ---------- dataset ML (untuk AE) dan fitur penghuni aktif ----------
dataset = hun0.copy(); dataset.insert(1, "hunian_id", dataset.penghuni_id.map(pen))
for c in ["tanggal_masuk", "tanggal_evaluasi", "tanggal_kontrak_berakhir"]: dataset[c] = dataset[c].map(dt)
lap_df = pd.DataFrame(L); sel = {r.laporan_id: r.tanggal_selesai for r in pekerjaan.itertuples() if r.status == "selesai"}
feat = []
for p in aktif:
    h = pen[p]; tgh = tagihan[(tagihan.hunian_id == h) & (pd.to_datetime(tagihan.jatuh_tempo) < SNAP)]; hari = []
    for t in tgh.itertuples():
        pp = pembayaran[(pembayaran.tagihan_id == t.tagihan_id) & (pembayaran.status != "ditolak")]
        d = (pd.Timestamp(pp.tanggal_bayar.iloc[0]) - pd.Timestamp(t.jatuh_tempo)).days if len(pp) else (SNAP - pd.Timestamp(t.jatuh_tempo)).days
        hari.append(d)
    late = [d for d in hari if d > 0]
    lp = lap_df[lap_df.pelapor_id == akun_of[p]]
    res = [(pd.Timestamp(sel[x.laporan_id]) - pd.Timestamp(x.o_tgl)).days for x in lp.itertuples() if x.laporan_id in sel]
    feat.append(dict(hunian_id=h, penghuni_id=h, kamar_id=kid[info[p]["kamar"]], durasi_hunian_bulan=max(1, round((SNAP - info[p]["masuk"]).days / 30.4)),
                     telat_bayar=len(late), rata_hari_telat=round(float(np.mean(late)), 1) if late else 0.0, jumlah_laporan=len(lp),
                     rata_hari_penyelesaian=round(float(np.mean(res)), 1) if res else 0.0, sisa_hari_kontrak=(info[p]["end"] - SNAP).days,
                     tipe_kamar=kamar0.set_index("kamar_id").tipe_kamar[info[p]["kamar"]], harga_sewa=info[p]["harga"],
                     jumlah_perpanjangan_sebelumnya=info[p]["c"] - 1, tanggal_evaluasi=dt(SNAP), tanggal_kontrak_berakhir=dt(info[p]["end"]),
                     skema_harga="baru" if info[p]["masuk"] >= TANGGAL_HARGA_BARU else "lama", periode_bayar_bulan=info[p]["k"], tambah_ac=int(info[p]["harga"] == HARGA_TAMBAH_AC)))
fitur_aktif = pd.DataFrame(feat)

# ---------- validasi ----------
V = dict(role={"penghuni", "penjaga", "pemilik"}, kamar_status={"kosong", "terisi", "perbaikan"}, hunian_status={"aktif", "selesai"},
         tagihan_status={"belum_bayar", "sebagian", "lunas", "terlambat"}, pembayaran_status={"menunggu_verifikasi", "diterima", "ditolak"},
         laporan_status={"menunggu", "diproses", "selesai", "ditolak"}, prioritas={"rendah", "sedang", "tinggi", "darurat"}, pekerjaan_status={"dijadwalkan", "dikerjakan", "selesai"})
assert set(akun.role) <= V["role"] and set(kamar.status) <= V["kamar_status"] and set(hunian.status) <= V["hunian_status"]
assert set(tagihan.status) <= V["tagihan_status"] and set(pembayaran.status) <= V["pembayaran_status"]
assert set(laporan.status) <= V["laporan_status"] and set(laporan.prioritas) <= V["prioritas"] and set(pekerjaan.status) <= V["pekerjaan_status"]
assert akun.username.is_unique and kamar.nomor_kamar.is_unique and penghuni.akun_id.is_unique
assert set(penghuni.akun_id) <= set(akun.akun_id) and set(hunian.penghuni_id) <= set(penghuni.penghuni_id) and set(hunian.kamar_id) <= set(kamar.kamar_id)
assert set(tagihan.hunian_id) <= set(hunian.hunian_id) and set(pembayaran.tagihan_id) <= set(tagihan.tagihan_id)
assert set(laporan.pelapor_id) <= set(akun.akun_id) and set(laporan.kamar_id) <= set(kamar.kamar_id) and set(pekerjaan.laporan_id) <= set(laporan.laporan_id)
assert (hunian.status == "aktif").sum() == (kamar.status == "terisi").sum() and hunian[hunian.status == "aktif"].kamar_id.is_unique
assert (pd.to_datetime(pekerjaan.tanggal_selesai.dropna()) >= pd.to_datetime(pekerjaan.loc[pekerjaan.tanggal_selesai.notna(), "tanggal_mulai"])).all()
assert pembayaran.loc[pembayaran.status == "menunggu_verifikasi", "diverifikasi_oleh"].isna().all()

# ---------- tulis CSV dan SQL ----------
TABEL = [("akun", akun), ("penghuni", penghuni), ("kamar", kamar), ("hunian", hunian), ("tagihan", tagihan), ("pembayaran", pembayaran),
         ("laporan", laporan), ("pekerjaan", pekerjaan), ("pengeluaran", pengeluaran)]
for n, df in TABEL: df.to_csv(f"{OUT}/{n}.csv", index=False)
tipe_kamar_of = kamar0.set_index("kamar_id").tipe_kamar
kontrak = pd.DataFrame([dict(kontrak_id=pen[p], hunian_id=pen[p], tanggal_mulai=dt(info[p]["masuk"]),
                             tanggal_berakhir=dt(info[p]["end"] if info[p]["aktif"] else info[p]["keluar"]), harga_bulanan=info[p]["harga"],
                             periode_bayar_bulan=info[p]["k"],
                             potongan_per_bulan=0 if (info[p]["masuk"] < TANGGAL_HARGA_BARU or info[p]["harga"] == HARGA_TAMBAH_AC) else HARGA_BARU[tipe_kamar_of[info[p]["kamar"]]] - info[p]["harga"],
                             skema_harga="baru" if info[p]["masuk"] >= TANGGAL_HARGA_BARU else "lama", tambah_ac=int(info[p]["harga"] == HARGA_TAMBAH_AC),
                             jumlah_perpanjangan=info[p]["c"] - 1) for p in pids])
kontrak.to_csv(f"{OUT}/kontrak_usulan.csv", index=False)   # USULAN tabel baru, belum ada di skema FS; tidak ikut seed.sql
dataset.to_csv(f"{OUT}/dataset_prediksi_perpanjangan.csv", index=False); fitur_aktif.to_csv(f"{OUT}/hunian_aktif_fitur.csv", index=False)
def v(x):
    if x is None or x is pd.NA or (isinstance(x, float) and np.isnan(x)): return "NULL"
    if isinstance(x, (bool, np.bool_)): return "true" if x else "false"
    if isinstance(x, (int, np.integer)): return str(int(x))
    if isinstance(x, (float, np.floating)): return repr(float(x))
    return "'" + str(x).replace("'", "''") + "'"
ID = {"akun": "akun_id", "penghuni": "penghuni_id", "kamar": "kamar_id", "hunian": "hunian_id", "tagihan": "tagihan_id", "pembayaran": "pembayaran_id",
      "laporan": "laporan_id", "pekerjaan": "pekerjaan_id", "pengeluaran": "pengeluaran_id"}
with open(f"{OUT}/seed.sql", "w", encoding="utf-8") as f:
    f.write("-- DATA DUMMY. Jalankan pada database KOSONG (urutan sudah sesuai foreign key). Kolom identity memakai OVERRIDING SYSTEM VALUE.\n-- Ganti nilai password dengan hash dari backend sebelum dipakai login.\nBEGIN;\n")
    for n, df in TABEL:
        cs = ", ".join(df.columns)
        for i in range(0, len(df), 500):
            vals = ",\n".join("(" + ", ".join(v(x) for x in row) + ")" for row in df.iloc[i:i + 500].astype(object).where(df.iloc[i:i + 500].notna(), None).itertuples(index=False, name=None))
            f.write(f"INSERT INTO public.{n} ({cs}) OVERRIDING SYSTEM VALUE VALUES\n{vals};\n")
        f.write(f"SELECT setval(pg_get_serial_sequence('public.{n}', '{ID[n]}'), (SELECT MAX({ID[n]}) FROM public.{n}));\n")
    f.write("COMMIT;\n")
print({n: len(df) for n, df in TABEL}); print("dataset_prediksi:", len(dataset), "| hunian_aktif_fitur:", len(fitur_aktif))
print("kamar:", kamar.status.value_counts().to_dict()); print("tagihan:", tagihan.status.value_counts().to_dict())
print("pembayaran:", pembayaran.status.value_counts().to_dict()); print("laporan:", laporan.status.value_counts().to_dict(), "| pekerjaan:", pekerjaan.status.value_counts().to_dict())
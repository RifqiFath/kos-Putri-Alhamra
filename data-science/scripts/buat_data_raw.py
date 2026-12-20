"""Buat data_raw (sengaja dikotori) dari tabel bersih v2.1, lengkap dengan kunci jawaban.

Masukan  : db_seed/ (kamar, hunian, tagihan, pembayaran, laporan, pekerjaan, pengeluaran)
           data_ai/dataset_prediksi_perpanjangan.csv
Keluaran : data_raw/<tabel>_raw.csv   -> bahan latihan wrangling (kotor)
           data_clean/<tabel>.csv     -> kunci jawaban (salinan tabel bersih)
           kunci/kunci_kotoran.csv    -> daftar setiap kotoran yang disuntikkan
           kunci/ringkasan_kotoran.csv

Jalankan dari folder induk:  python buat_data_raw.py
Seluruh data adalah DUMMY. Kotoran disuntikkan oleh skrip ini (seed tetap), bukan kotoran asli UMKM.
"""
import numpy as np
import pandas as pd
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent.parent)

SEED = 42
DB_SEED, DATA_AI = Path('db_seed'), Path('data_ai')
OUT_RAW, OUT_CLEAN, KUNCI = Path('data_raw'), Path('data_clean'), Path('kunci')

TABEL = {  # nama tabel: (folder, kolom kunci utama)
    'hunian': (DB_SEED, 'hunian_id'), 'tagihan': (DB_SEED, 'tagihan_id'),
    'pembayaran': (DB_SEED, 'pembayaran_id'), 'laporan': (DB_SEED, 'laporan_id'),
    'pekerjaan': (DB_SEED, 'pekerjaan_id'), 'pengeluaran': (DB_SEED, 'pengeluaran_id'),
    'dataset_prediksi_perpanjangan': (DATA_AI, 'id'),
}
KOLOM_TANGGAL = {
    'hunian': ['tanggal_masuk', 'tanggal_keluar'], 'tagihan': ['jatuh_tempo'],
    'pembayaran': ['tanggal_bayar'], 'pekerjaan': ['tanggal_mulai', 'tanggal_selesai'],
    'pengeluaran': ['tanggal'],
    'dataset_prediksi_perpanjangan': ['tanggal_masuk', 'tanggal_evaluasi', 'tanggal_kontrak_berakhir'],
}
KOLOM_KASUS = {  # (tabel, kolom): proporsi baris yang penulisannya tidak seragam
    ('laporan', 'kategori'): .04, ('laporan', 'prioritas'): .03, ('tagihan', 'status'): .03,
    ('pengeluaran', 'kategori'): .04, ('dataset_prediksi_perpanjangan', 'tipe_kamar'): .04,
    ('dataset_prediksi_perpanjangan', 'label_perpanjangan'): .03,
}
JUMLAH_DUPLIKAT = {'hunian': 2, 'tagihan': 13, 'pembayaran': 13, 'laporan': 5, 'pekerjaan': 5,
                   'pengeluaran': 4, 'dataset_prediksi_perpanjangan': 4}


def baca(path):
    return pd.read_csv(path, dtype=str, keep_default_na=False)


# ---------------------------------------------------------------- penyuntikan kotoran
def kotori(clean, rng):
    raw = {n: df.copy() for n, df in clean.items()}
    log = []

    def catat(tabel, pk, kolom, jenis, asli, kotor):
        log.append((tabel, pk, kolom, jenis, asli, kotor))

    def set_sel(tabel, idx, kolom, nilai, jenis):
        pkcol = TABEL[tabel][1]
        df = raw[tabel]
        catat(tabel, df.at[idx, pkcol], kolom, jenis, df.at[idx, kolom], nilai)
        df.at[idx, kolom] = nilai

    terpakai = {n: {} for n in raw}  # tabel -> kolom -> set(idx) agar kotoran tidak bertumpuk

    def pilih(tabel, kolom, kandidat, n):
        kandidat = [i for i in kandidat if i not in terpakai[tabel].get(kolom, set())]
        n = min(n, len(kandidat))
        idx = list(rng.choice(kandidat, size=n, replace=False))
        terpakai[tabel].setdefault(kolom, set()).update(idx)
        return idx

    # 1. pekerjaan: tanggal mulai dan selesai tertukar (3 baris)
    pk = raw['pekerjaan']
    ada = [i for i in pk.index if pk.at[i, 'tanggal_selesai'] != '']
    for i in pilih('pekerjaan', 'tanggal_mulai', ada, 3):
        m, s = pk.at[i, 'tanggal_mulai'], pk.at[i, 'tanggal_selesai']
        catat('pekerjaan', pk.at[i, 'pekerjaan_id'], 'tanggal_mulai|tanggal_selesai', 'tanggal_tertukar', f'{m}|{s}', f'{s}|{m}')
        pk.at[i, 'tanggal_mulai'], pk.at[i, 'tanggal_selesai'] = s, m
        terpakai['pekerjaan'].setdefault('tanggal_selesai', set()).add(i)

    # 2. pengeluaran: nilai ekstrem (jumlah x10, 3 baris, bukan kategori konstan)
    pe = raw['pengeluaran']
    jml = pe['jumlah'].astype(int)
    kandidat = [i for i in pe.index if pe.at[i, 'kategori'] in ('kebersihan', 'listrik_air', 'perbaikan') and jml[i] > 0]
    for i in pilih('pengeluaran', 'jumlah', kandidat, 3):
        set_sel('pengeluaran', i, 'jumlah', str(int(jml[i]) * 10), 'nilai_ekstrem_x10')

    # 3. nilai kosong yang masih bisa dipulihkan / diimputasi
    t_jml = clean['tagihan'].set_index('tagihan_id')['jumlah']
    pb = raw['pembayaran']
    kandidat = [i for i in pb.index if t_jml.get(pb.at[i, 'tagihan_id']) == pb.at[i, 'jumlah']]
    for i in pilih('pembayaran', 'jumlah', kandidat, round(.03 * len(pb))):
        set_sel('pembayaran', i, 'jumlah', '', 'nilai_kosong')

    lp = raw['laporan']
    judul_ok = lp.groupby('judul')['kategori'].nunique()
    judul_ok = set(judul_ok[judul_ok == 1].index) & set(lp['judul'].value_counts()[lambda s: s >= 2].index)
    for i in pilih('laporan', 'kategori', [i for i in lp.index if lp.at[i, 'judul'] in judul_ok], round(.03 * len(lp))):
        set_sel('laporan', i, 'kategori', '', 'nilai_kosong')

    for i in pilih('pengeluaran', 'jumlah', list(pe.index), round(.035 * len(pe))):
        set_sel('pengeluaran', i, 'jumlah', '', 'nilai_kosong')

    dp = raw['dataset_prediksi_perpanjangan']
    for kol in ('rata_hari_telat', 'rata_hari_penyelesaian'):
        for i in pilih('dataset_prediksi_perpanjangan', kol, list(dp.index), 6):
            set_sel('dataset_prediksi_perpanjangan', i, kol, '', 'nilai_kosong')

    # 4. penulisan tidak seragam (huruf besar/kecil, spasi)
    for (tabel, kol), p in KOLOM_KASUS.items():
        df = raw[tabel]
        kandidat = [i for i in df.index if df.at[i, kol] != '']
        for i in pilih(tabel, kol, kandidat, max(2, round(p * len(df)))):
            v = df.at[i, kol]
            varian = [v.upper(), v.capitalize(), f' {v} ', f'{v} '][int(rng.integers(0, 4))]
            if varian == v:
                varian = f' {v}'
            set_sel(tabel, i, kol, varian, 'penulisan_tidak_seragam')

    # 5. format periode tagihan: 2021-01 -> 01/2021
    tg = raw['tagihan']
    for i in pilih('tagihan', 'periode', list(tg.index), round(.05 * len(tg))):
        y, m = tg.at[i, 'periode'].split('-')
        set_sel('tagihan', i, 'periode', f'{m}/{y}', 'format_periode')

    # 6. format tanggal campur: DD/MM/YYYY dan YYYY-MM-DD 00:00:00
    for tabel, kolom_list in KOLOM_TANGGAL.items():
        df = raw[tabel]
        for kol in kolom_list:
            for i in df.index:
                v = df.at[i, kol]
                if len(v) != 10 or v[4] != '-':
                    continue
                r = rng.random()
                if r < .12:
                    y, m, d = v.split('-')
                    set_sel(tabel, i, kol, f'{d}/{m}/{y}', 'format_tanggal_dmy')
                elif r < .24:
                    set_sel(tabel, i, kol, f'{v} 00:00:00', 'format_tanggal_datetime')

    # 7. baris duplikat penuh (salinan baris yang sudah kotor), diselipkan acak
    for tabel, n in JUMLAH_DUPLIKAT.items():
        df = raw[tabel]
        pkcol = TABEL[tabel][1]
        idx = rng.choice(df.index, size=n, replace=False)
        salinan = df.loc[idx].copy()
        for i in idx:
            catat(tabel, df.at[i, pkcol], '-', 'baris_duplikat', '', '')
        df['_urut'] = np.arange(len(df), dtype=float)
        salinan['_urut'] = rng.uniform(0, len(df), size=n)
        gabung = pd.concat([df, salinan]).sort_values('_urut', kind='mergesort').drop(columns='_urut')
        raw[tabel] = gabung.reset_index(drop=True)

    return raw, pd.DataFrame(log, columns=['tabel', 'pk', 'kolom', 'jenis', 'nilai_asli', 'nilai_kotor'])


# ---------------------------------------------------------------- pembersih referensi (untuk verifikasi)
def tgl_iso(s):
    s = s.strip()
    if not s:
        return ''
    if '/' in s:
        d, m, y = s.split('/')
        return f'{y}-{m}-{d}'
    return s[:10]


def bersihkan_referensi(raw):
    out = {n: df.copy() for n, df in raw.items()}
    for n, df in out.items():
        out[n] = df.drop_duplicates().reset_index(drop=True)
    for tabel, kols in KOLOM_TANGGAL.items():
        for kol in kols:
            out[tabel][kol] = out[tabel][kol].map(tgl_iso)
    tg = out['tagihan']
    tg['periode'] = tg['periode'].map(lambda s: f"{s.split('/')[1]}-{s.split('/')[0]}" if '/' in s else s)
    for (tabel, kol) in KOLOM_KASUS:
        df = out[tabel]
        kunci = df[kol].str.strip().str.lower()
        kanon = df[kol].str.strip().groupby(kunci).agg(lambda s: s.value_counts().idxmax())
        df[kol] = kunci.map(kanon)
    pk = out['pekerjaan']
    tukar = (pk['tanggal_selesai'] != '') & (pk['tanggal_selesai'] < pk['tanggal_mulai'])
    pk.loc[tukar, ['tanggal_mulai', 'tanggal_selesai']] = pk.loc[tukar, ['tanggal_selesai', 'tanggal_mulai']].values
    pe = out['pengeluaran']
    nilai = pd.to_numeric(pe['jumlah'], errors='coerce')
    med = nilai.groupby(pe['kategori']).transform('median')
    ekstrem = nilai > 3 * med
    nilai[ekstrem] = nilai[ekstrem] / 10
    pe['jumlah'] = nilai.fillna(med).round().astype(int).astype(str)
    pb = out['pembayaran']
    jt = out['tagihan'].set_index('tagihan_id')['jumlah']
    kosong = pb['jumlah'] == ''
    pb.loc[kosong, 'jumlah'] = pb.loc[kosong, 'tagihan_id'].map(jt)
    lp = out['laporan']
    peta = lp[lp['kategori'] != ''].drop_duplicates('judul').set_index('judul')['kategori']
    kosong = lp['kategori'] == ''
    lp.loc[kosong, 'kategori'] = lp.loc[kosong, 'judul'].map(peta)
    dp = out['dataset_prediksi_perpanjangan']
    telat = pd.to_numeric(dp['telat_bayar'])
    for kol, nol in (('rata_hari_telat', telat == 0), ('rata_hari_penyelesaian', pd.to_numeric(dp['jumlah_laporan']) == 0)):
        v = pd.to_numeric(dp[kol], errors='coerce')
        med = v[v > 0].median()
        v = v.fillna(pd.Series(np.where(nol, 0.0, med), index=dp.index))
        dp[kol] = v.round(1).map(lambda x: f'{x:.1f}')
    return out


def verifikasi(clean, raw):
    bersih = bersihkan_referensi(raw)
    print('\nVerifikasi pembersih referensi terhadap kunci jawaban:')
    for n, asli in clean.items():
        pkcol = TABEL[n][1]
        a = asli.copy()
        b = bersih[n].copy()
        for df in (a, b):
            df['_k'] = pd.to_numeric(df[pkcol])
        a = a.sort_values('_k').reset_index(drop=True).drop(columns='_k')
        b = b.sort_values('_k').reset_index(drop=True).drop(columns='_k')
        if a.shape != b.shape:
            print(f'  {n:32s} UKURAN BEDA {a.shape} vs {b.shape}')
            continue
        beda = {c: int((a[c] != b[c]).sum()) for c in a.columns if (a[c] != b[c]).any()}
        print(f'  {n:32s} {"identik" if not beda else "selisih " + str(beda)}')


# ---------------------------------------------------------------- utama
def main():
    rng = np.random.default_rng(SEED)
    clean = {n: baca(f / f'{n}.csv') for n, (f, _) in TABEL.items()}
    kamar = baca(DB_SEED / 'kamar.csv')
    raw, log = kotori(clean, rng)
    for d in (OUT_RAW, OUT_CLEAN, KUNCI):
        d.mkdir(exist_ok=True)
    for n in TABEL:
        raw[n].to_csv(OUT_RAW / f'{n}_raw.csv', index=False)
        clean[n].to_csv(OUT_CLEAN / f'{n}.csv', index=False)
    kamar.to_csv(OUT_RAW / 'kamar_raw.csv', index=False)  # tidak dikotori
    kamar.to_csv(OUT_CLEAN / 'kamar.csv', index=False)
    log.to_csv(KUNCI / 'kunci_kotoran.csv', index=False)
    ring = log.groupby(['tabel', 'jenis']).size().rename('jumlah').reset_index()
    ring.to_csv(KUNCI / 'ringkasan_kotoran.csv', index=False)
    print('Baris per tabel (bersih -> raw):')
    for n in TABEL:
        print(f'  {n:32s} {len(clean[n]):5d} -> {len(raw[n]):5d}')
    print('\nKotoran yang disuntikkan:')
    print(ring.to_string(index=False))
    verifikasi(clean, raw)


if __name__ == '__main__':
    main()

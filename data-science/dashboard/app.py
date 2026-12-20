"""Dasbor Kos Putri Alhamra v1 (Streamlit). DATA DUMMY.

Jalankan dari folder data-science/:   streamlit run dashboard/app.py
Membaca: data_wrangled/, temuan.csv, model/ (hasil 02_wrangling, 03_eda, 04_model).
"""
import io
import json
import os
from pathlib import Path

import joblib
import pandas as pd
import streamlit as st

ROOT = Path(os.environ.get('DS_ROOT', Path(__file__).resolve().parent.parent))
DATA, MODEL = ROOT / 'data_wrangled', ROOT / 'model'
BATAS, TINGKAT = [0, .40, .65, 1.0001], ['rendah', 'sedang', 'tinggi']   # sama dengan 04_model.ipynb
WARNA = {'rendah': '#C6E0B4', 'sedang': '#FFE699', 'tinggi': '#F4B183'}

st.set_page_config(page_title='Dasbor Kos Putri Alhamra', layout='wide')


def rp(x):
    return 'Rp' + f'{x:,.0f}'.replace(',', '.')


def beri_skor(df, model, kolom):
    out = df.copy()
    out['skor_risiko'] = model.predict_proba(df[kolom])[:, 1].round(3)
    out['tingkat_risiko'] = pd.cut(out['skor_risiko'], BATAS, labels=TINGKAT, right=False).astype(str)
    return out


@st.cache_data
def muat():
    tanggal = {'hunian': ['tanggal_masuk', 'tanggal_keluar'], 'tagihan': ['jatuh_tempo'], 'pembayaran': ['tanggal_bayar'],
               'pekerjaan': ['tanggal_mulai', 'tanggal_selesai'], 'pengeluaran': ['tanggal']}
    d = {}
    for t in ['kamar', 'hunian', 'tagihan', 'pembayaran', 'laporan', 'pekerjaan', 'pengeluaran']:
        df = pd.read_csv(DATA / f'{t}.csv')
        for k in tanggal.get(t, []):
            df[k] = pd.to_datetime(df[k])
        d[t] = df
    kamar = d['kamar']
    tipe = d['hunian'][['hunian_id', 'kamar_id']].merge(kamar[['kamar_id', 'tipe']], on='kamar_id')[['hunian_id', 'tipe']]
    bayar = (d['pembayaran'].merge(d['tagihan'][['tagihan_id', 'hunian_id', 'jatuh_tempo']], on='tagihan_id')
             .merge(tipe, on='hunian_id'))
    bayar['hari_telat'] = (bayar.tanggal_bayar - bayar.jatuh_tempo).dt.days.clip(lower=0)
    lap = (d['laporan'].merge(kamar[['kamar_id', 'tipe']], on='kamar_id')
           .merge(d['pekerjaan'][['laporan_id', 'tanggal_selesai']], on='laporan_id', how='left'))
    lap['dibuat'] = pd.to_datetime(lap.created_at.str[:10])
    lap['hari_selesai'] = (lap.tanggal_selesai - lap.dibuat).dt.days
    return dict(bayar=bayar, tag=d['tagihan'].merge(tipe, on='hunian_id'), lap=lap, keluar=d['pengeluaran'],
                kamar=kamar, acuan=pd.to_datetime(kamar.updated_at.str[:10]).max())


@st.cache_data
def muat_csv(path):
    return pd.read_csv(path) if Path(path).exists() else pd.DataFrame()


@st.cache_resource
def muat_model():
    return joblib.load(MODEL / 'model_perpanjangan.joblib')


D = muat()
st.sidebar.title('Kos Putri Alhamra')
halaman = st.sidebar.radio('Halaman', ['Ringkasan', 'Keuangan', 'Operasional', 'Penghuni berisiko', 'Unggah CSV'])
tmin, tmax = D['keluar'].tanggal.min().date(), D['acuan'].date()
rentang = st.sidebar.date_input('Rentang tanggal', (tmin, tmax), min_value=tmin, max_value=tmax)
if len(rentang) != 2:
    st.info('Pilih tanggal awal dan tanggal akhir.')
    st.stop()
awal, akhir = rentang
semua_tipe = sorted(D['kamar'].tipe.unique())
tipe = st.sidebar.multiselect('Tipe kamar', semua_tipe, default=semua_tipe)
JENIS = ['Pemasukan', 'Pengeluaran']
pilih_jenis = st.sidebar.multiselect('Jenis transaksi', JENIS, default=JENIS)
jenis = [j for j in JENIS if j in pilih_jenis]
st.sidebar.caption('Pengeluaran tidak terhubung ke tipe kamar, jadi tidak ikut tersaring. '
                   'Jenis transaksi memengaruhi halaman Ringkasan (kartu keuangan) dan Keuangan.')


def saring(df, kolom):
    return df[(df[kolom].dt.date >= awal) & (df[kolom].dt.date <= akhir) & df.tipe.isin(tipe)]


bayar, lap = saring(D['bayar'], 'tanggal_bayar'), saring(D['lap'], 'dibuat')
keluar = D['keluar'][(D['keluar'].tanggal.dt.date >= awal) & (D['keluar'].tanggal.dt.date <= akhir)]
tag = D['tag'][D['tag'].tipe.isin(tipe)]
masuk = bayar[bayar.status == 'diterima']
belum = tag[tag.status != 'lunas']


def bulanan():
    m = masuk.groupby(masuk.tanggal_bayar.dt.to_period('M').dt.to_timestamp()).jumlah.sum().rename('Pemasukan')
    k = keluar.groupby(keluar.tanggal.dt.to_period('M').dt.to_timestamp()).jumlah.sum().rename('Pengeluaran')
    f = pd.concat([m, k], axis=1).fillna(0)
    f['Saldo bersih'] = f['Pemasukan'] - f['Pengeluaran']
    return f


st.title('Dasbor Kos Putri Alhamra')
st.caption(f'⚠️ Data dummy untuk pengembangan, bukan kondisi kos sebenarnya. Tanggal acuan data: {D["acuan"]:%d-%m-%Y}. '
           'Bulan terakhir belum penuh.')
risiko = muat_csv(MODEL / 'skor_risiko_penghuni_aktif.csv')

if halaman == 'Ringkasan':
    kartu = []
    if 'Pemasukan' in jenis:
        kartu.append(('Pemasukan', rp(masuk.jumlah.sum()), None))
    if 'Pengeluaran' in jenis:
        kartu.append(('Pengeluaran', rp(keluar.jumlah.sum()), None))
    if len(jenis) == 2:
        kartu.append(('Saldo bersih', rp(masuk.jumlah.sum() - keluar.jumlah.sum()), None))
    if 'Pemasukan' in jenis:
        kartu.append(('Tagihan belum lunas', f'{len(belum)}', rp(belum.jumlah.sum())))
    if kartu:
        for kolom, (judul, nilai, delta) in zip(st.columns(len(kartu)), kartu):
            kolom.metric(judul, nilai, delta, delta_color='off')
    else:
        st.info('Pilih minimal satu jenis transaksi pada filter di samping untuk menampilkan kartu keuangan.')
    a, b, c, e = st.columns(4)
    kmr = D['kamar'][D['kamar'].tipe.isin(tipe)]
    terisi = int((kmr.status == 'terisi').sum())
    a.metric('Okupansi', f'{terisi}/{len(kmr)}', f'{terisi / len(kmr):.0%}' if len(kmr) else '-', delta_color='off')
    b.metric('Laporan belum selesai', int(lap.status.isin(['menunggu', 'diproses']).sum()))
    c.metric('Pembayaran telat', f'{(masuk.hari_telat > 0).mean():.0%}' if len(masuk) else '-')
    e.metric('Penghuni berisiko tinggi', int((risiko.tingkat_risiko == 'tinggi').sum()) if len(risiko) else '-')
    st.subheader('Temuan dan rekomendasi')
    temuan = muat_csv(ROOT / 'docs' / 'temuan.csv')
    for _, r in temuan.iterrows():
        with st.expander(f'{r.no}. {r.pertanyaan}', expanded=r.no <= 3):
            st.write(r.temuan)
            st.success(f'Rekomendasi: {r.rekomendasi_dasbor}')
            st.caption(r.catatan)
    st.caption('Teks temuan dihitung pada seluruh data, tidak mengikuti filter di samping.')

elif halaman == 'Keuangan':
    if not jenis:
        st.info('Pilih minimal satu jenis transaksi pada filter di samping.')
        st.stop()
    f = bulanan()[jenis + (['Saldo bersih'] if len(jenis) == 2 else [])]
    if st.radio('Periode grafik', ['12 bulan terakhir', 'Seluruh rentang'], horizontal=True) == '12 bulan terakhir':
        f = f.tail(12)
    st.subheader(f'{" dan ".join(j.lower() for j in jenis).capitalize()} per bulan (Rp juta)')
    st.line_chart(f / 1e6)
    kiri, kanan = st.columns(2)
    with kiri:
        if 'Pengeluaran' in jenis:
            st.subheader('Komposisi pengeluaran')
            st.bar_chart(keluar.groupby('kategori').jumlah.sum().sort_values() / 1e6, horizontal=True)
        else:
            st.caption('Komposisi pengeluaran disembunyikan karena jenis transaksi pengeluaran tidak dipilih.')
    with kanan:
        if 'Pemasukan' in jenis:
            st.subheader('Tagihan belum lunas')
            status = st.multiselect('Status', sorted(belum.status.unique()), default=sorted(belum.status.unique()))
            st.dataframe(belum[belum.status.isin(status)].sort_values('jatuh_tempo')[
                ['tagihan_id', 'hunian_id', 'tipe', 'periode', 'jumlah', 'jatuh_tempo', 'status']], hide_index=True)
        else:
            st.caption('Tagihan belum lunas disembunyikan karena jenis transaksi pemasukan tidak dipilih.')

elif halaman == 'Operasional':
    kiri, kanan = st.columns(2)
    with kiri:
        st.subheader('Laporan per kategori')
        st.bar_chart(lap.kategori.value_counts().sort_values(), horizontal=True)
    with kanan:
        st.subheader('Hari sampai selesai per prioritas')
        sel = lap[lap.status == 'selesai']
        st.dataframe(sel.groupby('prioritas').hari_selesai.agg(laporan='size', rata_hari='mean', maks_hari='max')
                     .reindex(['tinggi', 'sedang', 'rendah']).round(1))
    st.subheader('Laporan belum selesai')
    buka = lap[lap.status.isin(['menunggu', 'diproses'])].assign(umur_hari=lambda x: (D['acuan'] - x.dibuat).dt.days)
    st.dataframe(buka.sort_values('umur_hari', ascending=False)[
        ['laporan_id', 'kamar_id', 'tipe', 'judul', 'kategori', 'prioritas', 'status', 'umur_hari']], hide_index=True)
    st.subheader('Pembayaran telat per tipe kamar')
    t = masuk.groupby('tipe').agg(pembayaran=('hari_telat', 'size'), persen_telat=('hari_telat', lambda s: (s > 0).mean() * 100))
    st.dataframe(t.round(1))
    st.caption('Tipe dengan sedikit kamar (misalnya AC Berdua, satu kamar) tidak cukup untuk disimpulkan.')

elif halaman == 'Penghuni berisiko':
    st.subheader('Skor risiko tidak memperpanjang (penghuni aktif)')
    if risiko.empty:
        st.warning('Berkas model/skor_risiko_penghuni_aktif.csv belum ada. Jalankan 04_model.ipynb.')
    else:
        a, b = st.columns(2)
        pilih = a.multiselect('Tingkat risiko', TINGKAT, default=TINGKAT)
        evaluasi = b.multiselect('Status evaluasi', sorted(risiko.status_evaluasi.unique()), default=sorted(risiko.status_evaluasi.unique()))
        r = risiko[risiko.tingkat_risiko.isin(pilih) & risiko.status_evaluasi.isin(evaluasi) & risiko.tipe_kamar.isin(tipe)]
        st.dataframe(r.style.map(lambda v: f'background-color: {WARNA.get(v, "")}', subset=['tingkat_risiko']), hide_index=True)
        st.caption('Skor = peluang tidak memperpanjang (0-1). Status "pantau" berarti kontrak masih lama, jadi skor belum '
                   'untuk dijadikan keputusan. Model dilatih pada data dummy; pola di dalamnya ditanam oleh generator data.')

else:
    st.subheader('Skor risiko dari CSV unggahan')
    info = json.loads((MODEL / 'model_info.json').read_text(encoding='utf-8'))
    kolom = info['urutan_kolom_input']
    st.write('Kolom yang dibutuhkan:', ', '.join(f'`{k}`' for k in kolom))
    st.download_button('Unduh templat CSV', ','.join(kolom) + '\n0,0,0,0,0\n', file_name='templat_skor_risiko.csv', mime='text/csv')
    berkas = st.file_uploader('Unggah CSV (satu baris per penghuni)', type='csv')
    if berkas is not None:
        try:
            df = pd.read_csv(berkas)
            hilang = [k for k in kolom if k not in df.columns]
            if hilang:
                st.error('Kolom belum lengkap: ' + ', '.join(hilang))
            else:
                hasil = beri_skor(df, muat_model(), kolom)
                st.dataframe(hasil.style.map(lambda v: f'background-color: {WARNA.get(v, "")}', subset=['tingkat_risiko']), hide_index=True)
                buf = io.StringIO(); hasil.to_csv(buf, index=False)
                st.download_button('Unduh hasil', buf.getvalue(), file_name='hasil_skor_risiko.csv', mime='text/csv')
                st.caption('Nilai kosong diisi dengan median data latih. Skor dari data dummy; bukan keputusan final.')
        except Exception as e:
            st.error(f'CSV tidak dapat diproses: {e}')

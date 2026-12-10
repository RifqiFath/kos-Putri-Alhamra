"""Feature engineering untuk model prediksi perpanjangan sewa kos."""

import re

import pandas as pd

ENGINEERED_FEATURES = [
    "rasio_telat_per_bulan",
    "rasio_keluhan_per_bulan",
    "rasio_telat_per_perpanjangan",
]


def normalisasi_tipe_kamar(val) -> str:
    """Normalisasi inkonsistensi label tipe kamar (mis. 'Non-AC' -> 'NonAC')."""
    if pd.isna(val):
        return "NonAC"
    text = re.sub(r"\s+", " ", str(val).strip())
    if not text:
        return "NonAC"
    low = re.sub(r"\s+", " ", text.lower().replace("-", " ")).strip()
    if low in {"non ac", "nonac", "non ac sendiri", "nonac sendiri"}:
        return "NonAC"
    if low in {"non ac berdua", "nonac berdua"}:
        return "NonAC Berdua"
    if low in {"ac", "ac sendiri"}:
        return "AC"
    if low == "ac berdua":
        return "AC Berdua"
    return text


def tambah_fitur_turunan(df: pd.DataFrame) -> pd.DataFrame:
    """Tambahkan fitur rasio perilaku penghuni dan normalisasi tipe_kamar tanpa kebocoran label.

    Fungsi top-level (bukan lambda / bukan di __main__) agar Pipeline yang
    dibungkus FunctionTransformer dapat diserialisasi dengan joblib.
    """
    out = df.copy()
    if "tipe_kamar" in out.columns:
        out["tipe_kamar"] = out["tipe_kamar"].apply(normalisasi_tipe_kamar)

    durasi = pd.to_numeric(out["durasi_hunian_bulan"], errors="coerce").fillna(0).clip(lower=1)
    telat = pd.to_numeric(out["telat_bayar"], errors="coerce").fillna(0)
    laporan = pd.to_numeric(out["jumlah_laporan"], errors="coerce").fillna(0)
    perpanjangan = pd.to_numeric(out["jumlah_perpanjangan_sebelumnya"], errors="coerce").fillna(0)

    out["rasio_telat_per_bulan"] = telat / durasi
    out["rasio_keluhan_per_bulan"] = laporan / durasi
    out["rasio_telat_per_perpanjangan"] = telat / (perpanjangan + 1)
    return out

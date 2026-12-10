"""Unit tests for tabular feature engineering in src/features.py."""

from joblib import dump, load
import pandas as pd
import pytest
from sklearn.preprocessing import FunctionTransformer

from src.features import ENGINEERED_FEATURES, normalisasi_tipe_kamar, tambah_fitur_turunan


def test_tambah_fitur_turunan_values_and_no_mutation():
    """tambah_fitur_turunan computes expected ratios without mutating input DataFrame."""
    df = pd.DataFrame([
        {
            "durasi_hunian_bulan": 4,
            "telat_bayar": 2,
            "jumlah_laporan": 1,
            "jumlah_perpanjangan_sebelumnya": 1,
            "tipe_kamar": "AC",
        },
        {
            "durasi_hunian_bulan": 0,
            "telat_bayar": 3,
            "jumlah_laporan": 2,
            "jumlah_perpanjangan_sebelumnya": 0,
            "tipe_kamar": "NonAC",
        },
    ])
    original_cols = list(df.columns)
    out = tambah_fitur_turunan(df)

    assert list(df.columns) == original_cols
    for col in ENGINEERED_FEATURES:
        assert col in out.columns

    assert out.loc[0, "rasio_telat_per_bulan"] == pytest.approx(0.5)
    assert out.loc[0, "rasio_keluhan_per_bulan"] == pytest.approx(0.25)
    assert out.loc[0, "rasio_telat_per_perpanjangan"] == pytest.approx(1.0)

    # durasi_hunian_bulan=0 is clipped to 1 (no division by zero)
    assert out.loc[1, "rasio_telat_per_bulan"] == pytest.approx(3.0)
    assert out.loc[1, "rasio_keluhan_per_bulan"] == pytest.approx(2.0)
    assert out.loc[1, "rasio_telat_per_perpanjangan"] == pytest.approx(3.0)


def test_function_transformer_joblib_roundtrip(tmp_path):
    """FunctionTransformer(tambah_fitur_turunan) can be dumped and reloaded with joblib."""
    ft = FunctionTransformer(tambah_fitur_turunan, validate=False)
    path = tmp_path / "ft.joblib"
    dump(ft, path)
    loaded = load(path)

    sample = pd.DataFrame([{
        "durasi_hunian_bulan": 6,
        "telat_bayar": 0,
        "jumlah_laporan": 3,
        "jumlah_perpanjangan_sebelumnya": 2,
    }])
    transformed = loaded.transform(sample)
    assert transformed.loc[0, "rasio_keluhan_per_bulan"] == pytest.approx(0.5)
    assert transformed.loc[0, "rasio_telat_per_perpanjangan"] == pytest.approx(0.0)


def test_normalisasi_tipe_kamar_in_pipeline():
    """normalisasi_tipe_kamar & tambah_fitur_turunan standardize variant room-type labels without mutating input."""
    assert normalisasi_tipe_kamar("Non-AC") == "NonAC"
    assert normalisasi_tipe_kamar("  Non-AC  Berdua ") == "NonAC Berdua"
    assert normalisasi_tipe_kamar("AC Sendiri") == "AC"
    assert normalisasi_tipe_kamar("AC Berdua") == "AC Berdua"
    assert normalisasi_tipe_kamar("") == "NonAC"
    assert normalisasi_tipe_kamar(None) == "NonAC"

    df = pd.DataFrame([
        {
            "durasi_hunian_bulan": 6,
            "telat_bayar": 1,
            "jumlah_laporan": 2,
            "jumlah_perpanjangan_sebelumnya": 0,
            "tipe_kamar": "Non-AC",
        },
        {
            "durasi_hunian_bulan": 12,
            "telat_bayar": 0,
            "jumlah_laporan": 0,
            "jumlah_perpanjangan_sebelumnya": 1,
            "tipe_kamar": "Non-AC Berdua",
        },
    ])
    out = tambah_fitur_turunan(df)
    assert df.loc[0, "tipe_kamar"] == "Non-AC"  # input not mutated
    assert out.loc[0, "tipe_kamar"] == "NonAC"
    assert out.loc[1, "tipe_kamar"] == "NonAC Berdua"

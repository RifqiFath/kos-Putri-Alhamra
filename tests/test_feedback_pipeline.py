"""Unit test untuk Active Learning / Continuous Learning Flywheel (src/retrain_from_feedback.py)."""

import csv
import pytest

from src.preprocess import Preprocessor
from src.retrain_from_feedback import (
    evaluate_promotion_gate,
    load_feedback_csv,
    load_feedback_from_db,
    merge_base_and_feedback,
    normalize_feedback_row,
)


def test_normalize_feedback_row_db_and_ai_schemas():
    """Memetakan skema DB (plumbing->air, darurat->tinggi) & format AI serta menolak baris tidak valid."""
    row_db = normalize_feedback_row({
        "judul": "Pipa kamar mandi pecah",
        "deskripsi": "Air membanjiri lantai sejak subuh",
        "kategori": "Plumbing",
        "prioritas": "DARURAT",
    })
    assert row_db == {
        "teks": "Pipa kamar mandi pecah. Air membanjiri lantai sejak subuh",
        "kategori": "air",
        "urgensi": "tinggi",
    }

    row_ai = normalize_feedback_row({
        "teks": "Lampu kamar berkedip terus",
        "kategori": "listrik",
        "urgensi": "sedang",
    })
    assert row_ai == {
        "teks": "Lampu kamar berkedip terus",
        "kategori": "listrik",
        "urgensi": "sedang",
    }

    # Baris tidak valid harus dikembalikan None
    assert normalize_feedback_row({"teks": "", "kategori": "air", "urgensi": "rendah"}) is None
    assert normalize_feedback_row({"teks": "Kabel rusak", "kategori": "tidak_dikenal", "urgensi": "tinggi"}) is None
    assert normalize_feedback_row({"teks": "Kabel rusak", "kategori": "listrik", "urgensi": "ekstrem"}) is None


def test_load_feedback_csv_and_deduplicate_merge(tmp_path):
    """Membaca CSV feedback campuran DB/AI, membuang baris invalid, dan deduplikasi dengan prioritas koreksi."""
    csv_file = tmp_path / "feedback.csv"
    with open(csv_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["judul", "deskripsi", "kategori", "prioritas"])
        writer.writeheader()
        writer.writerow({
            "judul": "Keran wastafel patah",
            "deskripsi": "Air menyembur deras ke lantai",
            "kategori": "plumbing",
            "prioritas": "darurat",
        })
        writer.writerow({
            "judul": "Stop kontak berasap",
            "deskripsi": "Bau gosong di dekat kasur",
            "kategori": "listrik",
            "prioritas": "tinggi",
        })
        writer.writerow({
            "judul": "Baris invalid",
            "deskripsi": "Kategori salah",
            "kategori": "unknown",
            "prioritas": "rendah",
        })

    feedback_rows, skipped = load_feedback_csv(str(csv_file))
    assert len(feedback_rows) == 2
    assert skipped == 1
    assert feedback_rows[0]["kategori"] == "air"
    assert feedback_rows[0]["urgensi"] == "tinggi"

    base_rows = [
        {"teks": "Stop kontak berasap. Bau gosong di dekat kasur", "kategori": "lainnya", "urgensi": "sedang"},
        {"teks": "Cat tembok kamar terkelupas tipis", "kategori": "furnitur", "urgensi": "rendah"},
    ]
    pre = Preprocessor(use_stemmer=False, remove_stopwords=False)
    merged_rows, merged_texts, summary = merge_base_and_feedback(base_rows, feedback_rows, pre)

    assert len(merged_rows) == 3
    assert len(merged_texts) == 3
    assert summary["feedback_unik_baru"] == 1
    assert summary["feedback_koreksi_existing"] == 1
    assert summary["duplikat_dihapus"] == 1

    # Koreksi manusia harus menang atas label lama untuk teks yang identik
    by_clean = {pre.clean(r["teks"]): r for r in merged_rows}
    corrected = by_clean[pre.clean("Stop kontak berasap. Bau gosong di dekat kasur")]
    assert corrected["kategori"] == "listrik"
    assert corrected["urgensi"] == "tinggi"


def test_evaluate_promotion_gate_pass_and_reject():
    """Promotion gate meluluskan Challenger >= 0.80 dalam margin dan menolak regresi / bawah 0.80."""
    champion = {
        "laporan_kategori": {"holdout_f1_macro": 0.9336},
        "laporan_urgensi": {"holdout_f1_macro": 0.8722},
    }

    # 1. Lulus: naik atau turun tipis masih dalam min_margin (-0.005)
    ok_pass, reason_pass = evaluate_promotion_gate(
        champion,
        {
            "laporan_kategori": {"holdout_f1_macro": 0.9380},
            "laporan_urgensi": {"holdout_f1_macro": 0.8690},
        },
        min_margin=-0.005,
    )
    assert ok_pass is True
    assert "Disetujui" in reason_pass

    # 2. Ditolak: regresi urgensi melebihi margin (-0.0222 < -0.005)
    ok_reg, reason_reg = evaluate_promotion_gate(
        champion,
        {
            "laporan_kategori": {"holdout_f1_macro": 0.9400},
            "laporan_urgensi": {"holdout_f1_macro": 0.8500},
        },
        min_margin=-0.005,
    )
    assert ok_reg is False
    assert "regresi" in reason_reg.lower()
    assert "laporan_urgensi" in reason_reg

    # 3. Ditolak: di bawah lantai PRD 0.80 meskipun tanpa Champion
    ok_floor, reason_floor = evaluate_promotion_gate(
        {},
        {"laporan_kategori": 0.91, "laporan_urgensi": 0.78},
    )
    assert ok_floor is False
    assert "0.80" in reason_floor

    # 4. Lulus bila tanpa Champion dan keduanya >= 0.80
    ok_first, reason_first = evaluate_promotion_gate(
        {},
        {"laporan_kategori": 0.89, "laporan_urgensi": 0.84},
    )
    assert ok_first is True
    assert "Disetujui" in reason_first


def test_load_feedback_from_db_missing_url_friendly_error(monkeypatch):
    """--from-db tanpa DATABASE_URL mengangkat RuntimeError yang jelas."""
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        load_feedback_from_db(database_url="")

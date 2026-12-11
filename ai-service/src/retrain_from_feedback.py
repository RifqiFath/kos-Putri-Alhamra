"""Active Learning / Continuous Learning Flywheel untuk model klasifikasi Laporan.

Membaca umpan balik / koreksi manusia (pemilik atau penjaga) dari CSV atau PostgreSQL,
memetakan skema DB ke skema AI, menggabungkan secara bebas duplikat dengan dataset dasar,
lalu menjalankan evaluasi Champion vs Challenger bebas data leakage.

Default berjalan dalam mode dry-run (tidak menimpa artefak produksi). Promosi model
hanya dilakukan bila flag ``--promote`` diberikan DAN promotion gate lulus.

Contoh penggunaan (dari folder ``ai-service/``):
    ..\\venv\\Scripts\\python.exe -m src.retrain_from_feedback --feedback-csv feedback.csv
    ..\\venv\\Scripts\\python.exe -m src.retrain_from_feedback --from-db --promote
"""

from __future__ import annotations

import argparse
import csv
from datetime import datetime
import json
import os
import sys

from dotenv import load_dotenv
from joblib import dump
from sklearn.pipeline import Pipeline

from src.preprocess import Preprocessor, get_hybrid_tfidf_vectorizer
from src.train import (
    DATA_DIR,
    EXTRA_LAPORAN,
    LAPORAN_DATA_FILE,
    LAPORAN_VERSION,
    MODEL_DIR,
    _make_calibrated_svc,
    _select_shared_laporan_tfidf,
    deduplicate_by_clean_text,
    evaluate_text_target,
    read_laporan,
)

VALID_KATEGORI = {"air", "listrik", "furnitur", "kebersihan", "lainnya"}
VALID_URGENSI = {"rendah", "sedang", "tinggi"}

# Pemetaan skema PostgreSQL backend -> skema model AI
DB_TO_AI_KATEGORI = {
    "plumbing": "air",
    "air": "air",
    "listrik": "listrik",
    "furnitur": "furnitur",
    "kebersihan": "kebersihan",
    "lainnya": "lainnya",
}
DB_TO_AI_URGENSI = {
    "darurat": "tinggi",
    "tinggi": "tinggi",
    "sedang": "sedang",
    "rendah": "rendah",
}

MIN_FLOOR_F1 = 0.80

FEEDBACK_SQL_QUERY = """
SELECT l.judul, l.deskripsi, l.kategori, l.prioritas
  FROM laporan l
 WHERE l.kategori IS NOT NULL
   AND l.prioritas IS NOT NULL
   AND l.status NOT IN ('ditolak', 'dibatalkan')
   AND (
     l.perlu_ditinjau = FALSE
     OR EXISTS (
       SELECT 1
         FROM riwayat_laporan r
        WHERE r.laporan_id = l.laporan_id
          AND r.aksi IN ('kategori_dikoreksi', 'ditinjau')
     )
   )
 ORDER BY l.laporan_id
"""


def normalize_feedback_row(row: dict) -> dict | None:
    """Normalisasi 1 baris feedback (format AI atau format DB) ke skema AI valid."""
    if not isinstance(row, dict):
        return None

    teks = str(row.get("teks") or "").strip()
    if not teks:
        bagian = [
            str(row.get("judul") or "").strip(),
            str(row.get("deskripsi") or "").strip(),
        ]
        teks = ". ".join(p for p in bagian if p)

    raw_kat = str(row.get("kategori") or "").strip().lower()
    raw_urg = str(row.get("urgensi") or row.get("prioritas") or "").strip().lower()

    kategori = DB_TO_AI_KATEGORI.get(raw_kat)
    urgensi = DB_TO_AI_URGENSI.get(raw_urg)

    if not teks or kategori not in VALID_KATEGORI or urgensi not in VALID_URGENSI:
        return None

    return {
        "teks": teks,
        "kategori": kategori,
        "urgensi": urgensi,
    }


def load_feedback_csv(csv_path: str) -> tuple[list[dict], int]:
    """Baca dan validasi feedback manusia dari file CSV."""
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"File feedback CSV tidak ditemukan: {csv_path}")

    valid_rows: list[dict] = []
    skipped = 0
    with open(csv_path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for raw_row in reader:
            norm = normalize_feedback_row(raw_row)
            if norm is None:
                skipped += 1
            else:
                valid_rows.append(norm)
    return valid_rows, skipped


def load_feedback_from_db(database_url: str | None = None) -> tuple[list[dict], int]:
    """Ambil feedback laporan terverifikasi dari PostgreSQL menggunakan DATABASE_URL."""
    load_dotenv()
    url = (database_url or os.getenv("DATABASE_URL") or "").strip()
    if not url:
        raise RuntimeError(
            "DATABASE_URL belum diset. Set variabel lingkungan DATABASE_URL atau gunakan --feedback-csv."
        )

    driver = None
    for mod_name in ("psycopg", "psycopg2"):
        try:
            driver = __import__(mod_name)
            break
        except ImportError:
            continue

    if driver is None:
        raise RuntimeError(
            "Driver PostgreSQL ('psycopg' atau 'psycopg2') belum terpasang di environment ini. "
            "Pasang driver PostgreSQL atau gunakan opsi --feedback-csv <path>."
        )

    valid_rows: list[dict] = []
    skipped = 0
    conn = driver.connect(url)
    try:
        with conn.cursor() as cur:
            cur.execute(FEEDBACK_SQL_QUERY)
            columns = [desc[0] for desc in cur.description]
            for record in cur.fetchall():
                raw_row = dict(zip(columns, record))
                norm = normalize_feedback_row(raw_row)
                if norm is None:
                    skipped += 1
                else:
                    valid_rows.append(norm)
    finally:
        conn.close()

    return valid_rows, skipped


def merge_base_and_feedback(
    base_rows: list[dict],
    feedback_rows: list[dict],
    preprocessor: Preprocessor,
) -> tuple[list[dict], list[str], dict]:
    """Gabungkan dataset dasar dengan feedback manusia (koreksi manusia diprioritaskan) tanpa duplikat."""
    normalized_feedback = [
        norm for row in feedback_rows if (norm := normalize_feedback_row(row)) is not None
    ]
    _, base_clean_texts, base_stats = deduplicate_by_clean_text(base_rows, preprocessor)
    base_seen = set(base_clean_texts)

    # Prioritaskan label koreksi manusia saat teks bersih identik dengan baris historis
    combined_raw = normalized_feedback + list(base_rows)
    unique_rows, unique_texts, merged_stats = deduplicate_by_clean_text(combined_raw, preprocessor)

    feedback_clean_set = {
        preprocessor.clean(r["teks"])
        for r in normalized_feedback
        if preprocessor.clean(r["teks"])
    }
    newly_added = len(feedback_clean_set - base_seen)
    overridden = len(feedback_clean_set & base_seen)

    summary = {
        "base_unik": base_stats["total_unik"],
        "feedback_valid": len(normalized_feedback),
        "feedback_unik_baru": newly_added,
        "feedback_koreksi_existing": overridden,
        "total_gabungan_unik": merged_stats["total_unik"],
        "duplikat_dihapus": merged_stats["duplikat_dihapus"],
        "total_mentah": merged_stats["total_mentah"],
    }
    return unique_rows, unique_texts, summary


def _extract_target_f1(metrics: dict, target: str) -> float | None:
    """Ambil nilai float F1-macro dari format flat maupun nested metadata."""
    if not isinstance(metrics, dict) or target not in metrics:
        return None
    val = metrics[target]
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, dict):
        for key in ("holdout_test_f1_macro", "holdout_f1_macro", "f1_macro"):
            if key in val and isinstance(val[key], (int, float)):
                return float(val[key])
    return None


def extract_champion_metrics(metadata_path: str) -> dict:
    """Baca metrik Champion (laporan_kategori & laporan_urgensi) dari models/metadata.json."""
    if not os.path.exists(metadata_path):
        return {}
    with open(metadata_path, "r", encoding="utf-8") as f:
        meta = json.load(f)
    targets = meta.get("targets") or {}
    champion: dict = {}
    for target in ("laporan_kategori", "laporan_urgensi"):
        t_info = targets.get(target) or {}
        if "holdout_test_f1_macro" in t_info:
            champion[target] = {
                "holdout_f1_macro": float(t_info["holdout_test_f1_macro"]),
                "best_cv_f1_macro": float(t_info.get("best_cv_f1_macro", 0.0)),
            }
    return champion


def evaluate_promotion_gate(
    champion_metrics: dict,
    challenger_metrics: dict,
    min_margin: float = -0.005,
) -> tuple[bool, str]:
    """Setujui promosi hanya jika kedua target >= 0.80 dan tidak regresi melebihi min_margin."""
    deltas: list[str] = []
    for target in ("laporan_kategori", "laporan_urgensi"):
        chal_f1 = _extract_target_f1(challenger_metrics, target)
        if chal_f1 is None:
            return False, f"Ditolak: metrik Challenger untuk '{target}' tidak tersedia."
        if chal_f1 < MIN_FLOOR_F1:
            return (
                False,
                f"Ditolak: Challenger '{target}' F1-macro {chal_f1:.4f} di bawah batas minimum {MIN_FLOOR_F1:.2f}.",
            )

        champ_f1 = _extract_target_f1(champion_metrics, target)
        if champ_f1 is not None:
            delta = round(chal_f1 - champ_f1, 6)
            if delta < min_margin:
                return (
                    False,
                    f"Ditolak: regresi pada '{target}' sebesar {delta:+.4f} "
                    f"(Champion {champ_f1:.4f} -> Challenger {chal_f1:.4f}, batas margin {min_margin:+.4f}).",
                )
            deltas.append(f"{target}: {champ_f1:.4f} -> {chal_f1:.4f} ({delta:+.4f})")
        else:
            deltas.append(f"{target}: {chal_f1:.4f} (tanpa Champion sebelumnya)")

    return True, "Disetujui: semua target lulus ambang >= 0.80 & batas margin (" + "; ".join(deltas) + ")."


def run_retrain_pipeline(
    feedback_rows: list[dict],
    *,
    promote: bool = False,
    min_margin: float = -0.005,
    base_csv_path: str | None = None,
    model_dir: str | None = None,
) -> dict:
    """Jalankan evaluasi Champion vs Challenger dan promosikan artefak hanya bila diminta & lulus gate."""
    base_path = base_csv_path or os.path.join(DATA_DIR, LAPORAN_DATA_FILE)
    target_model_dir = model_dir or MODEL_DIR
    metadata_path = os.path.join(target_model_dir, "metadata.json")

    preprocessor = Preprocessor(use_stemmer=False, remove_stopwords=False)
    base_rows = read_laporan(base_path)
    merged_rows, merged_texts, merge_summary = merge_base_and_feedback(
        base_rows, feedback_rows, preprocessor
    )
    lap_kat = [r["kategori"] for r in merged_rows]
    lap_urg = [r["urgensi"] for r in merged_rows]

    ex_lap_texts = [preprocessor.clean(r["teks"]) for r in EXTRA_LAPORAN]
    ex_lap_kat = [r["kategori"] for r in EXTRA_LAPORAN]
    ex_lap_urg = [r["urgensi"] for r in EXTRA_LAPORAN]

    dedup_stats = {
        "total_mentah": merge_summary["total_mentah"],
        "duplikat_dihapus": merge_summary["duplikat_dihapus"],
    }
    res_kat = evaluate_text_target(
        "laporan_kategori",
        merged_texts,
        lap_kat,
        ex_lap_texts,
        ex_lap_kat,
        dedup_stats=dedup_stats,
    )
    res_urg = evaluate_text_target(
        "laporan_urgensi",
        merged_texts,
        lap_urg,
        ex_lap_texts,
        ex_lap_urg,
        dedup_stats=dedup_stats,
    )

    champion_metrics = extract_champion_metrics(metadata_path)
    challenger_metrics = {
        "laporan_kategori": {
            "holdout_f1_macro": res_kat["summary"]["holdout_test_f1_macro"],
            "best_cv_f1_macro": res_kat["summary"]["best_cv_f1_macro"],
        },
        "laporan_urgensi": {
            "holdout_f1_macro": res_urg["summary"]["holdout_test_f1_macro"],
            "best_cv_f1_macro": res_urg["summary"]["best_cv_f1_macro"],
        },
    }

    approved, reason = evaluate_promotion_gate(
        champion_metrics, challenger_metrics, min_margin=min_margin
    )

    promoted = False
    if promote and approved:
        os.makedirs(target_model_dir, exist_ok=True)
        shared_cfg = _select_shared_laporan_tfidf(
            res_kat["tfidf_grid_summary"], res_urg["tfidf_grid_summary"]
        )
        lap_seen = set(merged_texts)
        final_ex_lap = [
            (t, k, u)
            for t, k, u in zip(ex_lap_texts, ex_lap_kat, ex_lap_urg)
            if t and t not in lap_seen
        ]
        all_texts = merged_texts + [t for t, _, _ in final_ex_lap]
        all_kat = lap_kat + [k for _, k, _ in final_ex_lap]
        all_urg = lap_urg + [u for _, _, u in final_ex_lap]

        final_vec = get_hybrid_tfidf_vectorizer(
            ngram_range=shared_cfg["ngram_range"],
            sublinear_tf=True,
            transformer_weights={"word": 1.0, "char": shared_cfg["char_weight"]},
        )
        final_vec.set_params(word__sublinear_tf=shared_cfg["sublinear_tf"])
        kat_pipe = Pipeline([
            ("tfidf", final_vec),
            ("clf", _make_calibrated_svc(c_value=shared_cfg["kat_C"])),
        ])
        kat_pipe.fit(all_texts, all_kat)

        extracted_vec = kat_pipe.named_steps["tfidf"]
        extracted_kat = kat_pipe.named_steps["clf"]
        extracted_urg = _make_calibrated_svc(c_value=shared_cfg["urg_C"])
        extracted_urg.fit(extracted_vec.transform(all_texts), all_urg)

        dump(extracted_vec, os.path.join(target_model_dir, "vectorizer.joblib"))
        dump(extracted_kat, os.path.join(target_model_dir, "laporan_kategori.joblib"))
        dump(extracted_urg, os.path.join(target_model_dir, "laporan_urgensi.joblib"))

        existing_meta: dict = {}
        if os.path.exists(metadata_path):
            with open(metadata_path, "r", encoding="utf-8") as f:
                existing_meta = json.load(f)

        existing_meta.setdefault("version", LAPORAN_VERSION)
        existing_meta["date"] = datetime.now().isoformat()
        existing_meta.setdefault("metrics_cv_5fold", {})
        existing_meta["metrics_cv_5fold"]["laporan_kategori_f1_macro"] = (
            res_kat["summary"]["perbandingan_model_cv5"]["CalibratedLinearSVC"]["ringkasan"]
        )
        existing_meta["metrics_cv_5fold"]["laporan_urgensi_f1_macro"] = (
            res_urg["summary"]["perbandingan_model_cv5"]["CalibratedLinearSVC"]["ringkasan"]
        )
        existing_meta["shared_laporan_tfidf"] = {
            "vectorizer_type": "FeatureUnion(word+char_wb_3_5)",
            "ngram_range": list(shared_cfg["ngram_range"]),
            "sublinear_tf": shared_cfg["sublinear_tf"],
            "char_ngram_range": [3, 5],
            "char_weight": shared_cfg["char_weight"],
            "kat_C": shared_cfg["kat_C"],
            "urg_C": shared_cfg["urg_C"],
            "avg_cv_f1_macro": shared_cfg["avg_cv_f1_macro"],
        }
        existing_meta.setdefault("targets", {})
        existing_meta["targets"]["laporan_kategori"] = res_kat["summary"]
        existing_meta["targets"]["laporan_urgensi"] = res_urg["summary"]
        existing_meta["last_feedback_retrain"] = {
            "timestamp": datetime.now().isoformat(),
            "feedback_summary": merge_summary,
            "gate_reason": reason,
        }
        with open(metadata_path, "w", encoding="utf-8") as f:
            json.dump(existing_meta, f, indent=2)
        promoted = True

    return {
        "mode": "promote" if promote else "dry-run",
        "timestamp": datetime.now().isoformat(),
        "feedback_summary": merge_summary,
        "champion_metrics": champion_metrics,
        "challenger_metrics": challenger_metrics,
        "min_margin": min_margin,
        "gate_approved": approved,
        "gate_reason": reason,
        "promoted": promoted,
    }


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Active Learning retraining flywheel (Champion vs Challenger) untuk model Laporan."
    )
    source_group = parser.add_mutually_exclusive_group(required=True)
    source_group.add_argument(
        "--feedback-csv",
        help="Path file CSV berisi feedback/koreksi manusia (kolom teks,kategori,urgensi atau judul,deskripsi,kategori,prioritas).",
    )
    source_group.add_argument(
        "--from-db",
        action="store_true",
        help="Ambil feedback laporan terverifikasi langsung dari PostgreSQL menggunakan DATABASE_URL.",
    )
    parser.add_argument(
        "--database-url",
        default=None,
        help="Override koneksi PostgreSQL (default membaca env DATABASE_URL).",
    )
    parser.add_argument(
        "--min-margin",
        type=float,
        default=-0.005,
        help="Batas toleransi regresi F1-macro Challenger dibanding Champion (default: -0.005).",
    )
    parser.add_argument(
        "--promote",
        action="store_true",
        help="Promosikan artefak model ke produksi bila promotion gate lulus (default: dry-run saja).",
    )
    parser.add_argument(
        "--base-csv",
        default=None,
        help="Override path dataset dasar (default: data/laporan_dummy_gabungan.csv).",
    )
    parser.add_argument(
        "--model-dir",
        default=None,
        help="Override direktori artefak model (default: models/).",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_arg_parser().parse_args(argv)
    try:
        if args.feedback_csv:
            feedback_rows, skipped = load_feedback_csv(args.feedback_csv)
        else:
            feedback_rows, skipped = load_feedback_from_db(args.database_url)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2, ensure_ascii=False), file=sys.stderr)
        return 1

    report = run_retrain_pipeline(
        feedback_rows,
        promote=args.promote,
        min_margin=args.min_margin,
        base_csv_path=args.base_csv,
        model_dir=args.model_dir,
    )
    report["feedback_baris_dilewati"] = skipped
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

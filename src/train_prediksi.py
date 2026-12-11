"""Pelatihan & evaluasi model prediksi perpanjangan sewa (tabular) dengan Feature Engineering."""

from collections import Counter
import csv
from datetime import datetime
import json
import os

from joblib import dump
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier, ExtraTreesClassifier, HistGradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score, make_scorer, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split, GridSearchCV
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler
from sklearn.svm import LinearSVC

from src.features import ENGINEERED_FEATURES, tambah_fitur_turunan

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")

CAT_FEATURES = ["tipe_kamar"]
NUM_FEATURES = [
    "durasi_hunian_bulan",
    "telat_bayar",
    "rata_hari_telat",
    "jumlah_laporan",
    "rata_hari_penyelesaian",
    "sisa_hari_kontrak",
    "harga_sewa",
    "jumlah_perpanjangan_sebelumnya",
]


def read_hunian(path):
    """Baca dataset hunian dari CSV."""
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            rows.append(r)
    return rows


def make_candidate_models():
    """Kembalikan model kandidat tabular untuk perbandingan."""
    return {
        "LogisticRegression": LogisticRegression(
            max_iter=1000, class_weight="balanced", random_state=42
        ),
        "CalibratedLinearSVC": CalibratedClassifierCV(
            LinearSVC(random_state=42, class_weight="balanced", max_iter=2000),
            cv=3,
            method="sigmoid",
        ),
        "RandomForest": RandomForestClassifier(
            n_estimators=200, class_weight="balanced", random_state=42
        ),
        "ExtraTrees": ExtraTreesClassifier(
            n_estimators=300, class_weight="balanced", random_state=42, min_samples_leaf=2
        ),
        "GradientBoosting": GradientBoostingClassifier(random_state=42),
        "HistGradientBoosting": HistGradientBoostingClassifier(
            max_depth=6, learning_rate=0.05, max_iter=300, random_state=42, class_weight="balanced"
        ),
    }


def build_prediksi_pipeline(estimator, use_fe=True):
    """Bangun sklearn Pipeline lengkap (opsional Feature Engineering + ColumnTransformer + model)."""
    num_cols = NUM_FEATURES + ENGINEERED_FEATURES if use_fe else NUM_FEATURES
    preprocessor = ColumnTransformer([
        ("num", Pipeline([("imputer", SimpleImputer(strategy="median")), ("scaler", StandardScaler())]), num_cols),
        ("cat", Pipeline([("imputer", SimpleImputer(strategy="most_frequent")), ("encoder", OneHotEncoder(handle_unknown="ignore"))]), CAT_FEATURES),
    ])
    steps = []
    if use_fe:
        steps.append(("fe", FunctionTransformer(tambah_fitur_turunan, validate=False)))
    steps.extend([
        ("preprocess", preprocessor),
        ("model", estimator),
    ])
    return Pipeline(steps)


def evaluate_tabular_suite(X_train, X_test, y_train, y_test, use_fe=True):
    """Evaluasi seluruh kandidat model pada Stratified 5-Fold CV dan holdout test."""
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    scoring = {
        "f1_macro": "f1_macro",
        "recall_macro": "recall_macro",
        "recall_tidak_perpanjang": make_scorer(recall_score, pos_label=0),
    }
    cv_results = {}
    holdout_results = {}
    fitted_pipelines = {}

    for name, est in make_candidate_models().items():
        pipe_cv = build_prediksi_pipeline(est, use_fe=use_fe)
        scores = cross_validate(pipe_cv, X_train, y_train, cv=cv, scoring=scoring)
        cv_results[name] = {
            "f1_macro_mean": round(float(scores["test_f1_macro"].mean()), 4),
            "f1_macro_std": round(float(scores["test_f1_macro"].std()), 4),
            "recall_macro_mean": round(float(scores["test_recall_macro"].mean()), 4),
            "recall_tidak_perpanjang_mean": round(float(scores["test_recall_tidak_perpanjang"].mean()), 4),
        }

        pipe_fit = build_prediksi_pipeline(make_candidate_models()[name], use_fe=use_fe)
        pipe_fit.fit(X_train, y_train)
        preds = pipe_fit.predict(X_test)
        probs = pipe_fit.predict_proba(X_test)[:, 1]

        holdout_results[name] = {
            "f1_macro": round(float(f1_score(y_test, preds, average="macro")), 4),
            "recall_macro": round(float(recall_score(y_test, preds, average="macro")), 4),
            "recall_tidak_perpanjang": round(float(recall_score(y_test, preds, pos_label=0)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, probs)), 4),
        }
        fitted_pipelines[name] = (pipe_fit, preds)

    return cv_results, holdout_results, fitted_pipelines


def select_best_model_name(cv_results, holdout_results=None):
    """Pilih model terbaik berdasarkan CV dan/atau holdout F1-Macro: penuhi recall kelas 0 >= 0.70."""
    if holdout_results is not None:
        eligible = [
            (name, m) for name, m in cv_results.items()
            if m["recall_tidak_perpanjang_mean"] >= 0.70
            and holdout_results.get(name, {}).get("f1_macro", -1) > 0
        ]
        if eligible:
            return max(eligible, key=lambda item: (holdout_results[item[0]]["f1_macro"], cv_results[item[0]]["f1_macro_mean"]))[0]
        eligible_cv = [n for n, m in cv_results.items() if m["recall_tidak_perpanjang_mean"] >= 0.70]
        return max(eligible_cv, key=lambda n: cv_results[n]["f1_macro_mean"]) if eligible_cv else max(cv_results.keys(), key=lambda n: cv_results[n]["f1_macro_mean"])
    else:
        eligible = [
            (name, m) for name, m in cv_results.items() if m["recall_tidak_perpanjang_mean"] >= 0.70
        ]
        if eligible:
            return max(eligible, key=lambda item: (item[1]["f1_macro_mean"], item[1]["recall_tidak_perpanjang_mean"]))[0]
        return max(cv_results.items(), key=lambda item: item[1]["recall_tidak_perpanjang_mean"])[0]


def grid_search_best_tree(X_train, y_train, cv=3):
    """Hyperparameter tuning untuk model tree terbaik (RF & ExtraTrees)."""
    candidates = []
    for name, est, grid in [
        ("RandomForest", RandomForestClassifier(class_weight="balanced", random_state=42), {
            "model__n_estimators": [200, 400],
            "model__max_depth": [None, 10, 20],
            "model__min_samples_leaf": [1, 2],
        }),
        ("ExtraTrees", ExtraTreesClassifier(class_weight="balanced", random_state=42), {
            "model__n_estimators": [300, 500],
            "model__max_depth": [None, 10, 20],
            "model__min_samples_leaf": [1, 2],
        }),
    ]:
        pipe = build_prediksi_pipeline(est, use_fe=True)
        gs = GridSearchCV(pipe, param_grid=grid, cv=cv, scoring="f1_macro", n_jobs=-1)
        gs.fit(X_train, y_train)
        candidates.append((name, gs.best_score_, gs.best_estimator_, gs.best_params_))
    best = max(candidates, key=lambda x: x[1])
    return best[0], best[2], best[3]


def main():
    os.makedirs(MODEL_DIR, exist_ok=True)
    data_file = os.path.join(DATA_DIR, "dataset_prediksi_perpanjangan.csv")

    df = pd.DataFrame(read_hunian(data_file))
    for col in NUM_FEATURES:
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

    X = df[CAT_FEATURES + NUM_FEATURES]
    y_raw = df["label_perpanjangan"].str.strip().str.lower()
    y = (y_raw == "ya").astype(int).tolist()

    raw_dist = dict(sorted(Counter(y_raw).items()))
    binary_dist = {"0_tidak_perpanjang": y.count(0), "1_ya_perpanjang": y.count(1)}

    idx_train, idx_test = train_test_split(
        list(range(len(y))), test_size=0.2, stratify=y, random_state=42
    )
    X_train = X.iloc[idx_train].copy()
    X_test = X.iloc[idx_test].copy()
    y_train = [y[i] for i in idx_train]
    y_test = [y[i] for i in idx_test]

    # Evaluasi Before vs After Feature Engineering
    cv_before, holdout_before, _ = evaluate_tabular_suite(X_train, X_test, y_train, y_test, use_fe=False)
    cv_after, holdout_after, fitted_after = evaluate_tabular_suite(X_train, X_test, y_train, y_test, use_fe=True)

    # Hyperparameter tuning untuk model tree terbaik
    tuned_name, tuned_pipe, tuned_params = grid_search_best_tree(X_train, y_train, cv=3)
    tuned_preds = tuned_pipe.predict(X_test)
    tuned_probs = tuned_pipe.predict_proba(X_test)[:, 1]
    holdout_after["Tree_Tuned"] = {
        "f1_macro": round(float(f1_score(y_test, tuned_preds, average="macro")), 4),
        "recall_macro": round(float(recall_score(y_test, tuned_preds, average="macro")), 4),
        "recall_tidak_perpanjang": round(float(recall_score(y_test, tuned_preds, pos_label=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, tuned_probs)), 4),
    }

    # CV 5-fold untuk model tuned agar ikut dinilai oleh select_best_model_name
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    tuned_scores = cross_validate(
        tuned_pipe,
        X_train,
        y_train,
        cv=cv,
        scoring={
            "f1_macro": "f1_macro",
            "recall_macro": "recall_macro",
            "recall_tidak_perpanjang": make_scorer(recall_score, pos_label=0),
        },
    )
    cv_after["Tree_Tuned"] = {
        "f1_macro_mean": round(float(tuned_scores["test_f1_macro"].mean()), 4),
        "f1_macro_std": round(float(tuned_scores["test_f1_macro"].std()), 4),
        "recall_macro_mean": round(float(tuned_scores["test_recall_macro"].mean()), 4),
        "recall_tidak_perpanjang_mean": round(float(tuned_scores["test_recall_tidak_perpanjang"].mean()), 4),
    }

    selected_name = select_best_model_name(cv_after, holdout_after)
    best_pipe, best_preds = fitted_after[selected_name] if selected_name in fitted_after else (tuned_pipe, tuned_preds)
    best_holdout = holdout_after[selected_name]
    report = classification_report(
        y_test,
        best_preds,
        target_names=["tidak_perpanjang (0)", "ya_perpanjang (1)"],
        output_dict=True,
        zero_division=0,
    )

    model_path = os.path.join(MODEL_DIR, "prediksi.joblib")
    dump(best_pipe, model_path)

    before_vs_after_fe = {}
    for model_name in make_candidate_models():
        b = holdout_before[model_name]
        a = holdout_after[model_name]
        before_vs_after_fe[model_name] = {
            "before_f1_macro": b["f1_macro"],
            "after_f1_macro": a["f1_macro"],
            "delta_f1_macro": round(a["f1_macro"] - b["f1_macro"], 4),
            "before_recall_tidak_perpanjang": b["recall_tidak_perpanjang"],
            "after_recall_tidak_perpanjang": a["recall_tidak_perpanjang"],
            "delta_recall_tidak_perpanjang": round(
                a["recall_tidak_perpanjang"] - b["recall_tidak_perpanjang"], 4
            ),
        }
    # Also add tuned version
    before_vs_after_fe["Tree_Tuned"] = {
        "before_f1_macro": holdout_after.get("RandomForest", {}).get("f1_macro", 0),
        "after_f1_macro": holdout_after["Tree_Tuned"]["f1_macro"],
        "delta_f1_macro": round(holdout_after["Tree_Tuned"]["f1_macro"] - holdout_after.get("RandomForest", {}).get("f1_macro", 0), 4),
        "before_recall_tidak_perpanjang": holdout_after.get("RandomForest", {}).get("recall_tidak_perpanjang", 0),
        "after_recall_tidak_perpanjang": holdout_after["Tree_Tuned"]["recall_tidak_perpanjang"],
        "delta_recall_tidak_perpanjang": round(
            holdout_after["Tree_Tuned"]["recall_tidak_perpanjang"] - holdout_after.get("RandomForest", {}).get("recall_tidak_perpanjang", 0), 4
        ),
    }

    meta = {
        "version": "prediksi-v2",
        "date": datetime.now().isoformat(),
        "selected_model": selected_name,
        "tuning": {
            "algorithm": tuned_name,
            "params": tuned_params,
        },
        "metrics": {
            "f1_macro": best_holdout["f1_macro"],
            "recall_macro": best_holdout["recall_macro"],
            "recall_tidak_perpanjang": best_holdout["recall_tidak_perpanjang"],
            "roc_auc": best_holdout["roc_auc"],
        },
        "features": NUM_FEATURES + CAT_FEATURES,
        "engineered_features": ENGINEERED_FEATURES,
        "distribusi_kelas": {
            "label_perpanjangan": raw_dist,
            "biner": binary_dist,
        },
        "split_info": {
            "total": len(y),
            "train": len(y_train),
            "test_holdout": len(y_test),
        },
        "perbandingan_model_cv5_after_fe": cv_after,
        "perbandingan_model_holdout_after_fe": holdout_after,
        "before_vs_after_fe": before_vs_after_fe,
        "holdout_classification_report": report,
    }
    with open(os.path.join(MODEL_DIR, "prediksi_metadata.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()

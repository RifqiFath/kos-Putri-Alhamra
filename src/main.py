"""FastAPI application for Alhamra AI inference."""

import asyncio
import hashlib
import hmac
import html
import json
import logging
import os
import re
import time
from collections import OrderedDict
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

import pandas as pd
import requests
from dotenv import load_dotenv
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.security import APIKeyHeader
from joblib import load

load_dotenv()

# ---------- Logging ----------
logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(name)s | %(message)s")
logger = logging.getLogger("alhamra-ai")

# ---------- Simple in-memory rate-limit & observability ----------
# {ip: {"count": int, "first_ts": float}}
_rate_limit: dict = {}
DEFAULT_RATE_LIMIT_COUNT = 60
RATE_LIMIT_COUNT = int(os.getenv("RATE_LIMIT_COUNT", str(DEFAULT_RATE_LIMIT_COUNT)))  # max request per window
RATE_LIMIT_WINDOW = int(os.getenv("RATE_LIMIT_WINDOW", "60"))                         # seconds
_RATE_LIMIT_EXEMPT_PATHS = {"/health", "/docs", "/openapi.json", "/redoc"}
_RATE_LIMIT_MAX_ENTRIES = 1000

_SERVICE_STARTED_AT = time.time()
_METRICS_MAX_ENDPOINTS = 50
_METRICS_EXEMPT_PATHS = {"/health", "/api/v1/metrics", "/docs", "/openapi.json", "/redoc"}


def _new_metrics_store() -> dict:
    return {
        "requests_total": 0,
        "errors_total": 0,
        "total_latency_ms": 0.0,
        "endpoints": {},
        "laporan_urgensi": {"rendah": 0, "sedang": 0, "tinggi": 0},
        "laporan_perlu_ditinjau": 0,
        "chat_total": 0,
        "chat_ditolak": 0,
        "chat_guard_ditolak": 0,
        "notifikasi": {"telegram": 0, "whatsapp": 0, "duplikat": 0},
    }


_metrics: dict = _new_metrics_store()


def reset_metrics() -> None:
    """Reset seluruh counter metrik observabilitas di memori (untuk unit test)."""
    _metrics.clear()
    _metrics.update(_new_metrics_store())


def _record_request_metric(path: str, status_code: int, elapsed_ms: float) -> None:
    """Rekam metrik request, error HTTP >= 400, dan latensi secara bounded (maks 50 path)."""
    if path in _METRICS_EXEMPT_PATHS:
        return
    ms = max(float(elapsed_ms), 0.0)
    is_err = int(status_code) >= 400
    _metrics["requests_total"] += 1
    _metrics["total_latency_ms"] += ms
    if is_err:
        _metrics["errors_total"] += 1

    endpoints = _metrics["endpoints"]
    ep = endpoints.get(path)
    if ep is None:
        if len(endpoints) >= _METRICS_MAX_ENDPOINTS:
            return
        ep = {"count": 0, "errors": 0, "total_ms": 0.0, "max_ms": 0.0}
        endpoints[path] = ep

    ep["count"] += 1
    if is_err:
        ep["errors"] += 1
    ep["total_ms"] += ms
    if ms > ep["max_ms"]:
        ep["max_ms"] = ms


def _format_uptime(seconds: float) -> str:
    """Format durasi uptime secara ringkas Bahasa Indonesia (mis. '12m 30d' atau '1j 15m')."""
    total_sec = max(int(seconds), 0)
    days, rem = divmod(total_sec, 86400)
    hours, rem = divmod(rem, 3600)
    minutes, secs = divmod(rem, 60)
    if days > 0:
        return f"{days}h {hours}j {minutes}m"
    if hours > 0:
        return f"{hours}j {minutes}m"
    if minutes > 0:
        return f"{minutes}m {secs}d"
    return f"{secs}d"


def _get_client_ip(request: Request) -> str:
    """Ambil IP klien dengan dukungan reverse proxy (X-Forwarded-For), fallback ke client.host."""
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        first_ip = xff.split(",")[0].strip()
        if first_ip:
            return first_ip
    client = request.client
    return client.host if client else "127.0.0.1"


def _prune_rate_limit(now: float) -> None:
    """Bersihkan entri IP kedaluwarsa bila jumlah key melebihi batas agar memori tetap terukur."""
    if len(_rate_limit) <= _RATE_LIMIT_MAX_ENTRIES:
        return
    expired = [k for k, v in _rate_limit.items() if now - v["first_ts"] > RATE_LIMIT_WINDOW]
    for k in expired:
        _rate_limit.pop(k, None)


async def _rate_limit_middleware(request: Request, call_next):
    """Per-IP rate limiter (support proxy X-Forwarded-For) + latency logging & X-Process-Time-Ms."""
    start_ts = time.perf_counter()
    path = request.url.path

    if path in _RATE_LIMIT_EXEMPT_PATHS:
        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - start_ts) * 1000, 2)
        response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
        logger.info(
            "request method=%s path=%s status=%s duration_ms=%.2f",
            request.method,
            path,
            response.status_code,
            elapsed_ms,
        )
        return response

    ip = _get_client_ip(request)
    now = time.monotonic()
    _prune_rate_limit(now)

    entry = _rate_limit.get(ip)
    if entry:
        if now - entry["first_ts"] > RATE_LIMIT_WINDOW:
            # window expired, reset
            _rate_limit[ip] = {"count": 1, "first_ts": now}
        else:
            if entry["count"] >= RATE_LIMIT_COUNT:
                elapsed_ms = round((time.perf_counter() - start_ts) * 1000, 2)
                response = JSONResponse(
                    status_code=429,
                    content={"error": {"kode": "KUOTA_HABIS", "pesan": "Terlalu banyak request, coba lagi nanti."}},
                )
                response.headers["x-ratelimit-remaining"] = "0"
                response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
                _record_request_metric(path, 429, elapsed_ms)
                logger.info(
                    "request method=%s path=%s status=429 duration_ms=%.2f ip=%s",
                    request.method,
                    path,
                    elapsed_ms,
                    ip,
                )
                return response
            entry["count"] += 1
    else:
        _rate_limit[ip] = {"count": 1, "first_ts": now}

    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start_ts) * 1000, 2)
    response.headers["x-ratelimit-remaining"] = str(max(RATE_LIMIT_COUNT - _rate_limit.get(ip, {}).get("count", 0), 0))
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
    _record_request_metric(path, response.status_code, elapsed_ms)
    logger.info(
        "request method=%s path=%s status=%s duration_ms=%.2f",
        request.method,
        path,
        response.status_code,
        elapsed_ms,
    )
    return response

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
API_KEY = os.getenv("AI_API_KEY", "")
AMBANG_KEYAKINAN = float(os.getenv("AI_AMBANG_KEYAKINAN", "0.7"))

@asynccontextmanager
async def lifespan(_: FastAPI):
    load_models()
    yield


app = FastAPI(
    title="Alhamra AI Service",
    description="Microservice AI untuk Kos Putri Alhamra — klasifikasi laporan, intent, dan chatbot RAG.",
    version="1.0.0",
    lifespan=lifespan,
)

# ---------- Rate limit & CORS middleware ----------
app.middleware("http")(_rate_limit_middleware)

raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()] or ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

from src.channels.router import format_telegram_html, format_whatsapp_text, proses_pesan_kanal
from src.preprocess import Preprocessor
from src.rag.engine import DEFAULT_GEMINI_MODEL, WHATSAPP_BASE_URL, build_whatsapp_fallback, is_prompt_injection
from src.schemas import (
    ChatRequest,
    ChatResponse,
    ErrorBody,
    HasilPrediksi,
    HealthResponse,
    IntentRequest,
    IntentResponse,
    LaporanRequest,
    LaporanResponse,
    NotifikasiRequest,
    NotifikasiResponse,
    PrediksiRequest,
    PrediksiResponse,
)

# ---------- Model loading (sekali saat startup) ----------

preprocessor: Preprocessor = Preprocessor(use_stemmer=False, remove_stopwords=False)
laporan_vec = None
laporan_kat_clf = None
laporan_urg_clf = None
intent_vec = None
intent_clf = None
prediksi_clf = None
rag_engine = None
metadata: dict = {}
prediksi_metadata: dict = {}


def load_models():
    global laporan_vec, laporan_kat_clf, laporan_urg_clf, intent_vec, intent_clf, prediksi_clf, rag_engine, metadata, prediksi_metadata
    try:
        laporan_vec = load(os.path.join(MODEL_DIR, "vectorizer.joblib"))
        laporan_kat_clf = load(os.path.join(MODEL_DIR, "laporan_kategori.joblib"))
        laporan_urg_clf = load(os.path.join(MODEL_DIR, "laporan_urgensi.joblib"))
        intent_vec = load(os.path.join(MODEL_DIR, "intent_vectorizer.joblib"))
        intent_clf = load(os.path.join(MODEL_DIR, "intent.joblib"))
        prediksi_clf = load(os.path.join(MODEL_DIR, "prediksi.joblib"))
        
        # Inisialisasi & index FAQ RAG (cek jumlah dokumen & hash SHA-256 isi faq.json)
        try:
            from src.rag.engine import RAGEngine
            rag_engine = RAGEngine()
            faq_path = os.path.join(os.path.dirname(MODEL_DIR), "data", "faq.json")
            if os.path.exists(faq_path):
                if hasattr(rag_engine.vs, "needs_reindex"):
                    should_reindex = rag_engine.vs.needs_reindex(faq_path)
                else:
                    with open(faq_path, "r", encoding="utf-8") as f:
                        expected_count = len(json.load(f))
                    should_reindex = bool(
                        expected_count and rag_engine.vs.collection.count() != expected_count
                    )
                if should_reindex:
                    rag_engine.vs.add_documents_from_json(faq_path)
        except Exception as exc:
            logger.warning("RAG engine tidak tersedia: %s", exc)
            rag_engine = None

        with open(os.path.join(MODEL_DIR, "metadata.json"), "r", encoding="utf-8") as f:
            metadata = json.load(f)
        prediksi_meta_path = os.path.join(MODEL_DIR, "prediksi_metadata.json")
        if os.path.exists(prediksi_meta_path):
            with open(prediksi_meta_path, "r", encoding="utf-8") as f:
                prediksi_metadata = json.load(f)
    except Exception as exc:
        raise RuntimeError(f"Gagal memuat model: {exc}") from exc


# ---------- Error handling seragam ----------

def _error(status_code: int, kode: str, pesan: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"error": {"kode": kode, "pesan": pesan}},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc):
    return _error(
        status.HTTP_400_BAD_REQUEST,
        "INPUT_TIDAK_VALID",
        "Format request tidak sesuai. Periksa kembali field dan tipe data yang dikirim.",
    )


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, dict) and "kode" in detail:
        return _error(exc.status_code, detail["kode"], detail.get("pesan", "Terjadi kesalahan."))
    return _error(exc.status_code, "LAYANAN_AI_GAGAL", str(detail))


# ---------- Auth ----------

api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def verify_api_key(key: str | None = Depends(api_key_header)):
    """Cek header X-API-Key. Lewati bila AI_API_KEY belum diset (mode dev)."""
    if not API_KEY:
        return
    if not hmac.compare_digest(key or "", API_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"kode": "KUNCI_TIDAK_VALID", "pesan": "API key salah atau tidak ada."},
        )


# ---------- Endpoints ----------

def _get_runtime_health_summary() -> tuple[bool, bool, int]:
    """Kembalikan status (models_loaded, rag_ready, faq_count) saat runtime."""
    models_loaded = all(
        m is not None
        for m in (
            laporan_vec,
            laporan_kat_clf,
            laporan_urg_clf,
            intent_vec,
            intent_clf,
            prediksi_clf,
        )
    )
    rag_ready = rag_engine is not None
    faq_count = 0
    if rag_engine is not None:
        try:
            faq_count = int(rag_engine.vs.collection.count())
        except Exception:
            faq_count = 0
    return models_loaded, rag_ready, faq_count


@app.get("/health", response_model=HealthResponse, tags=["System"])
def health():
    models_loaded, rag_ready, faq_count = _get_runtime_health_summary()

    return HealthResponse(
        status="ok",
        timestamp=datetime.now(timezone.utc).isoformat(),
        models_loaded=models_loaded,
        rag_ready=rag_ready,
        faq_count=faq_count,
        gemini_model=DEFAULT_GEMINI_MODEL,
    )


_KATEGORI_LABEL = {
    "air": "Air",
    "listrik": "Listrik",
    "furnitur": "Furnitur",
    "kebersihan": "Kebersihan",
    "lainnya": "Lainnya",
}
_URGENSI_LABEL = {
    "rendah": "Rendah",
    "sedang": "Sedang",
    "tinggi": "Tinggi",
}
_ALASAN_STOPWORDS = {
    "yang", "dan", "dari", "pada", "untuk", "dengan", "atau", "karena",
    "sudah", "belum", "tidak", "bisa", "ada", "jadi", "saat", "tapi",
    "juga", "saya", "kami", "ini", "itu", "nya", "nih", "deh", "sih",
    "aja", "bgt", "kak", "tolong", "mohon", "lapor", "laporan",
}


def _ekstrak_kata_dominan(cleaned_text: str, max_words: int = 3) -> list[str]:
    """Ambil hingga 3 kata bermakna dominan dari vectorizer kata atau teks bersih."""
    tokens = [tok for tok in cleaned_text.split() if len(tok) > 2 and tok not in _ALASAN_STOPWORDS]
    if not tokens:
        return []

    word_vec = None
    if laporan_vec is not None:
        if hasattr(laporan_vec, "transformer_list"):
            for name, trans in laporan_vec.transformer_list:
                if name == "word" and hasattr(trans, "transform") and hasattr(trans, "get_feature_names_out"):
                    word_vec = trans
                    break
        elif hasattr(laporan_vec, "get_feature_names_out") and hasattr(laporan_vec, "transform"):
            word_vec = laporan_vec

    if word_vec is not None:
        try:
            row = word_vec.transform([cleaned_text])
            feat_names = word_vec.get_feature_names_out()
            scored: list[tuple[float, str]] = []
            for col_idx, weight in zip(row.indices, row.data):
                term = str(feat_names[col_idx])
                if " " in term or len(term) <= 2 or term in _ALASAN_STOPWORDS:
                    continue
                scored.append((float(weight), term))
            if scored:
                scored.sort(key=lambda item: (-item[0], item[1]))
                top: list[str] = []
                for _, term in scored:
                    if term not in top:
                        top.append(term)
                    if len(top) >= max_words:
                        break
                if top:
                    return top
        except Exception:
            pass

    seen: list[str] = []
    for tok in tokens:
        if tok not in seen:
            seen.append(tok)
        if len(seen) >= max_words:
            break
    return seen


def _buat_alasan_laporan(
    cleaned_text: str,
    kategori: str,
    urgensi: str,
    kat_conf: float,
    urg_conf: float,
) -> str:
    """Bangun 1 kalimat ringkas explainable AI untuk klasifikasi laporan (maks 220 karakter)."""
    kat_label = _KATEGORI_LABEL.get(str(kategori).lower(), str(kategori).capitalize())
    urg_label = _URGENSI_LABEL.get(str(urgensi).lower(), str(urgensi).capitalize())
    kat_pct = round(float(kat_conf) * 100)
    urg_pct = round(float(urg_conf) * 100)
    top_words = _ekstrak_kata_dominan(cleaned_text, max_words=3)

    if top_words:
        kw_str = ", ".join(f"'{w}'" for w in top_words)
        alasan = (
            f"Terdeteksi kata kunci dominan: {kw_str} "
            f"→ kategori {kat_label} ({kat_pct}%), urgensi {urg_label} ({urg_pct}%)."
        )
    else:
        alasan = (
            f"Klasifikasi teks mengarah ke kategori {kat_label} ({kat_pct}%), "
            f"urgensi {urg_label} ({urg_pct}%)."
        )
    return alasan[:220]


@app.post(
    "/api/v1/laporan",
    response_model=LaporanResponse,
    tags=["Klasifikasi"],
    dependencies=[Depends(verify_api_key)],
    summary="Klasifikasi laporan kerusakan",
)
def classify_laporan(body: LaporanRequest):
    if not (laporan_vec and laporan_kat_clf and laporan_urg_clf):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"kode": "LAYANAN_AI_GAGAL", "pesan": "Model klasifikasi laporan belum dimuat."},
        )

    cleaned = preprocessor.clean(body.teks)
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"kode": "INPUT_TIDAK_VALID", "pesan": "Teks tidak valid setelah pembersihan."},
        )

    X = laporan_vec.transform([cleaned])
    kategori = laporan_kat_clf.predict(X)[0]
    urgensi = laporan_urg_clf.predict(X)[0]

    kat_conf = float(laporan_kat_clf.predict_proba(X)[0].max())
    urg_conf = float(laporan_urg_clf.predict_proba(X)[0].max())
    keyakinan = round((kat_conf + urg_conf) / 2, 4)
    perlu_ditinjau = min(kat_conf, urg_conf) < AMBANG_KEYAKINAN
    alasan = _buat_alasan_laporan(cleaned, kategori, urgensi, kat_conf, urg_conf)

    urg_key = str(urgensi).strip().lower()
    if urg_key in _metrics["laporan_urgensi"]:
        _metrics["laporan_urgensi"][urg_key] += 1
    if perlu_ditinjau:
        _metrics["laporan_perlu_ditinjau"] += 1

    return LaporanResponse(
        kategori=kategori,
        urgensi=urgensi,
        keyakinan=keyakinan,
        perlu_ditinjau=perlu_ditinjau,
        versi_model=metadata.get("version", "laporan-v1"),
        alasan=alasan,
    )


@app.post(
    "/api/v1/intent",
    response_model=IntentResponse,
    tags=["Klasifikasi"],
    dependencies=[Depends(verify_api_key)],
    summary="Klasifikasi intent pesan",
)
def classify_intent(body: IntentRequest):
    if not (intent_vec and intent_clf):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"kode": "LAYANAN_AI_GAGAL", "pesan": "Model klasifikasi intent belum dimuat."},
        )

    cleaned = preprocessor.clean(body.teks)
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"kode": "INPUT_TIDAK_VALID", "pesan": "Teks tidak valid setelah pembersihan."},
        )

    X = intent_vec.transform([cleaned])
    intent = intent_clf.predict(X)[0]
    keyakinan = round(float(intent_clf.predict_proba(X)[0].max()), 4)

    return IntentResponse(
        intent=intent,
        keyakinan=keyakinan,
        perlu_klarifikasi=keyakinan < AMBANG_KEYAKINAN,
    )


def _ekstrak_faktor_risiko(row: dict, risiko: str) -> list[str]:
    """Bangun maksimal 3 alasan singkat & mudah dipahami pemilik kos dari fitur perilaku penghuni."""
    faktor: list[str] = []
    telat = int(row.get("telat_bayar") or 0)
    rata_telat = float(row.get("rata_hari_telat") or 0.0)
    keluhan = int(row.get("jumlah_laporan") or 0)
    rata_selesai = float(row.get("rata_hari_penyelesaian") or 0.0)
    sisa = int(row.get("sisa_hari_kontrak") or 0)
    perpanjangan = int(row.get("jumlah_perpanjangan_sebelumnya") or 0)
    durasi = int(row.get("durasi_hunian_bulan") or 0)

    if telat >= 1:
        if rata_telat >= 1:
            faktor.append(f"Telat bayar {telat}x (rata-rata {round(rata_telat)} hari)")
        else:
            faktor.append(f"Telat bayar {telat}x")

    if keluhan >= 2:
        if rata_selesai >= 3:
            faktor.append(f"{keluhan} keluhan (selesai ~{round(rata_selesai)} hari)")
        else:
            faktor.append(f"{keluhan} keluhan fasilitas")
    elif keluhan == 1 and rata_selesai >= 4:
        faktor.append(f"Penanganan keluhan lambat (~{round(rata_selesai)} hari)")

    if sisa <= 30:
        faktor.append(f"Sisa kontrak {sisa} hari lagi")

    if perpanjangan == 0 and durasi <= 3 and risiko != "rendah":
        faktor.append("Penghuni baru (belum pernah perpanjang)")

    faktor = faktor[:3]
    if not faktor:
        if risiko == "rendah":
            faktor = ["Pola pembayaran & hunian stabil"]
        else:
            faktor = ["Perlu pemantauan menjelang akhir kontrak"]
    return faktor


@app.post(
    "/api/v1/prediksi",
    response_model=PrediksiResponse,
    tags=["Prediksi"],
    dependencies=[Depends(verify_api_key)],
    summary="Prediksi perpanjangan sewa",
)
def predict_perpanjangan(body: PrediksiRequest):
    if not prediksi_clf:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"kode": "LAYANAN_AI_GAGAL", "pesan": "Model prediksi belum dimuat."},
        )

    results = []
    complete_rows = []
    complete_indices = []

    for i, p in enumerate(body.penghuni):
        # Cek apakah field wajib lengkap (tidak None)
        if p.durasi_hunian is None or p.telat_bayar is None or p.total_keluhan is None or p.sisa_hari_kontrak is None:
            results.append((i, HasilPrediksi(
                id=p.id,
                skor_risiko=None,
                risiko="data_kurang",
                perlu_ditinjau=False,
                data_lengkap=False,
                faktor_risiko=["Data riwayat hunian belum lengkap"],
            )))
        else:
            complete_indices.append(i)
            complete_rows.append({
                "id": p.id,
                "tipe_kamar": p.tipe_kamar or "NonAC",
                "durasi_hunian_bulan": p.durasi_hunian,
                "telat_bayar": p.telat_bayar,
                "rata_hari_telat": p.rata_hari_telat or 0.0,
                "jumlah_laporan": p.total_keluhan,
                "rata_hari_penyelesaian": p.rata_hari_penyelesaian or 0.0,
                "sisa_hari_kontrak": p.sisa_hari_kontrak,
                "harga_sewa": p.harga_sewa or 800000.0,
                "jumlah_perpanjangan_sebelumnya": p.jumlah_perpanjangan_sebelumnya or 0,
            })

    if complete_rows:
        df = pd.DataFrame(complete_rows)
        probs = prediksi_clf.predict_proba(df)[:, 1]  # 1 = ya perpanjang
        for idx, orig_i in enumerate(complete_indices):
            p = body.penghuni[orig_i]
            skor = round(float(probs[idx]), 4)
            risiko_skor = round(1.0 - skor, 4)
            if risiko_skor >= 0.7:
                label = "tinggi"
            elif risiko_skor >= 0.4:
                label = "sedang"
            else:
                label = "rendah"

            results.append((orig_i, HasilPrediksi(
                id=p.id,
                skor_risiko=risiko_skor,
                risiko=label,
                perlu_ditinjau=label in ["tinggi", "sedang"],
                data_lengkap=True,
                faktor_risiko=_ekstrak_faktor_risiko(complete_rows[idx], label),
            )))

    # Urutkan kembali sesuai urutan input asli
    results.sort(key=lambda x: x[0])
    sorted_results = [r[1] for r in results]

    return PrediksiResponse(
        hasil=sorted_results,
        versi_model=prediksi_metadata.get("version", "prediksi-v2"),
    )


_FAQ_INFO_CUES = (
    "berapa",
    "brp",
    "brpan",
    "harga",
    "tarif",
    "diskon",
    "potongan",
    "sistem pembayaran",
    "jatuh tempo",
    "metode",
    "alamat",
    "lokasi",
    "dimana",
    "di mana",
    "jam malam",
    "aturan",
    "peraturan",
    "boleh",
    "fasilitas",
    "syarat",
    "dokumen",
    "survei",
    "sewa harian",
    "sewa mingguan",
    "cara ",
    "gimana",
    "bagaimana",
)
_KOS_DOMAIN_FAQ_CUES = (
    "dokumen",
    "survei",
    "jam malam",
    "alhamra",
    "pak yusuf",
    "jatuh tempo",
    "sewa",
    "website",
    "katalog",
    "portal",
    "login",
    "password",
    "chatbot",
    "bot",
    "asisten",
    "refund",
    "patungan",
    "kipas",
    "meja belajar",
    "dispenser",
    "rice cooker",
    "unri",
    "uin",
    "stifar",
)
_PERSONAL_TAGIHAN_CUES = (
    "cek tagihan",
    "tagihan saya",
    "tagihan bulan",
    "bukti bayar",
    "bukti pembayaran",
    "sudah transfer",
    "unggah bukti",
    "upload bukti",
    "status pembayaran",
    "struk",
    "invoice",
)


@app.post(
    "/api/v1/chat",
    response_model=ChatResponse,
    tags=["Chatbot RAG"],
    dependencies=[Depends(verify_api_key)],
    summary="Chatbot Tanya Jawab Berbasis RAG",
)
def chat_rag(body: ChatRequest):
    _metrics["chat_total"] += 1

    # Lapisan 1 pertahanan luar konteks & anti hybrid prompt injection (WP8.1)
    if is_prompt_injection(body.pesan):
        _metrics["chat_ditolak"] += 1
        _metrics["chat_guard_ditolak"] += 1
        return ChatResponse(
            jawaban=build_whatsapp_fallback(body.pesan),
            sumber=[],
            ditolak=True,
        )

    if intent_vec is not None and intent_clf is not None:
        cleaned_msg = preprocessor.clean(body.pesan)
        if cleaned_msg:
            X_int = intent_vec.transform([cleaned_msg])
            pred_intent = intent_clf.predict(X_int)[0]
            pred_conf = float(intent_clf.predict_proba(X_int)[0].max())
            lower_msg = body.pesan.lower()
            has_faq_cue = any(cue in lower_msg for cue in _FAQ_INFO_CUES)
            has_kos_domain_cue = any(cue in lower_msg for cue in _KOS_DOMAIN_FAQ_CUES)
            has_personal_tagihan_cue = any(cue in lower_msg for cue in _PERSONAL_TAGIHAN_CUES)

            if pred_intent == "luar_konteks" and pred_conf >= AMBANG_KEYAKINAN and not has_kos_domain_cue:
                _metrics["chat_ditolak"] += 1
                _metrics["chat_guard_ditolak"] += 1
                return ChatResponse(
                    jawaban=build_whatsapp_fallback(body.pesan),
                    sumber=[],
                    ditolak=True,
                )

            if pred_intent == "laporan" and pred_conf >= 0.80 and not has_faq_cue:
                detail_klasifikasi = ""
                if laporan_vec is not None and laporan_kat_clf is not None and laporan_urg_clf is not None:
                    try:
                        lap_res = classify_laporan(LaporanRequest(teks=body.pesan))
                        detail_klasifikasi = (
                            f" (terdeteksi kategori {lap_res.kategori.capitalize()}, "
                            f"urgensi {lap_res.urgensi.upper()})"
                        )
                    except Exception:
                        pass
                return ChatResponse(
                    jawaban=(
                        f"Sepertinya Anda ingin melaporkan kerusakan fasilitas{detail_klasifikasi}. "
                        "Silakan login ke website Kos Putri Alhamra lalu buka menu Lapor Kerusakan "
                        "agar foto kondisi awal dan progres perbaikan dapat segera ditangani penjaga kos. "
                        f"Jika kondisi darurat, silakan segera hubungi pengelola (Pak Yusuf) melalui WhatsApp: {WHATSAPP_BASE_URL}"
                    ),
                    sumber=["intent:laporan"],
                    ditolak=False,
                )

            if (
                pred_intent == "tagihan"
                and pred_conf >= 0.85
                and has_personal_tagihan_cue
                and not has_faq_cue
            ):
                return ChatResponse(
                    jawaban=(
                        "Untuk memeriksa status tagihan bulanan pribadi atau mengunggah bukti transfer sewa, "
                        "silakan login ke website Kos Putri Alhamra lalu buka menu Tagihan & Pembayaran. "
                        f"Jika butuh bantuan verifikasi langsung, hubungi Pak Yusuf melalui WhatsApp: {WHATSAPP_BASE_URL}"
                    ),
                    sumber=["intent:tagihan"],
                    ditolak=False,
                )

    if not rag_engine:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"kode": "LAYANAN_AI_GAGAL", "pesan": "Modul RAG belum diinisialisasi."},
        )
    try:
        konteks_dinamis = (body.konteks_dinamis or "").strip()
        if konteks_dinamis:
            res = rag_engine.generate_response(
                body.pesan,
                riwayat=body.riwayat,
                konteks_dinamis=konteks_dinamis,
            )
        else:
            res = rag_engine.generate_response(body.pesan, riwayat=body.riwayat)
        if res.get("ditolak"):
            _metrics["chat_ditolak"] += 1
        return ChatResponse(
            jawaban=res["jawaban"],
            sumber=res["sumber"],
            ditolak=res["ditolak"],
        )
    except Exception as exc:
        err_name = type(exc).__name__.lower()
        err_msg = str(exc).lower()
        if isinstance(exc, TimeoutError) or any(k in err_name or k in err_msg for k in ("timeout", "deadlineexceeded")):
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail={
                    "kode": "LAYANAN_AI_LAMBAT",
                    "pesan": "Layanan AI membutuhkan waktu terlalu lama untuk merespons. Silakan coba lagi beberapa saat nanti.",
                },
            )
        if any(k in err_name or k in err_msg for k in ("resourceexhausted", "429", "quota")):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "kode": "KUOTA_HABIS",
                    "pesan": "Kuota layanan AI Gemini sedang habis. Silakan coba lagi beberapa saat nanti.",
                },
            )
        logger.exception("Chat RAG gagal menghasilkan respons")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "kode": "LAYANAN_AI_GAGAL",
                "pesan": "Layanan AI sedang mengalami gangguan. Silakan coba lagi beberapa saat nanti.",
            },
        )


# ---------- Webhook Telegram & WhatsApp Cloud API (SQk) ----------

TELEGRAM_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "")  # opsional (pemilik / fallback)
TELEGRAM_GUARD_CHAT_IDS = os.getenv("TELEGRAM_GUARD_CHAT_IDS", "")  # opsional, daftar chat ID penjaga dipisah koma
TELEGRAM_WEBHOOK_SECRET = os.getenv("TELEGRAM_WEBHOOK_SECRET", "")
WHATSAPP_VERIFY_TOKEN = os.getenv("WHATSAPP_VERIFY_TOKEN", "")
WHATSAPP_ACCESS_TOKEN = os.getenv("WHATSAPP_ACCESS_TOKEN", "")
WHATSAPP_PHONE_NUMBER_ID = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")
WHATSAPP_API_VERSION = os.getenv("WHATSAPP_API_VERSION", "v21.0")
WHATSAPP_APP_SECRET = os.getenv("WHATSAPP_APP_SECRET", "")
WHATSAPP_OWNER_PHONE = os.getenv("WHATSAPP_OWNER_PHONE", "")
WHATSAPP_GUARD_PHONES = os.getenv("WHATSAPP_GUARD_PHONES", "")
WEB_APP_URL = os.getenv("WEB_APP_URL", "")

TELEGRAM_WELCOME_MESSAGE = (
    "Halo! Saya Alhamra AI, asisten virtual Kos Putri Alhamra.\n"
    "Silakan pilih tombol menu cepat di bawah kolom ketik (atau ketik /menu kapan saja), "
    "maupun tanyakan langsung seputar harga kamar, kamar AC/Non-AC, diskon, fasilitas, "
    "alamat, jam malam, atau lapor kerusakan!"
)

TELEGRAM_REPLY_KEYBOARD = {
    "keyboard": [
        ["💰 Harga & Diskon", "🛏️ Fasilitas & Kamar"],
        ["📍 Lokasi & Kampus", "📋 Jam Malam & Aturan"],
        ["🔧 Lapor Kerusakan", "💳 Tagihan & Bayar"],
        ["🌐 Website & Katalog", "📞 Hubungi Pak Yusuf"],
    ],
    "resize_keyboard": True,
    "is_persistent": True,
}

_WEBHOOK_DEDUP_MAX = 500
_telegram_seen_updates: OrderedDict[str, float] = OrderedDict()
_whatsapp_seen_messages: OrderedDict[str, float] = OrderedDict()
_notifikasi_dedup: OrderedDict[str, float] = OrderedDict()


def _is_duplicate_webhook_id(cache: OrderedDict, item_id) -> bool:
    """Catat ID webhook pada OrderedDict bounded (maks 500); True bila sudah pernah diproses."""
    if item_id is None:
        return False
    key = str(item_id).strip()
    if not key:
        return False
    if key in cache:
        cache.move_to_end(key)
        return True
    cache[key] = time.monotonic()
    while len(cache) > _WEBHOOK_DEDUP_MAX:
        cache.popitem(last=False)
    return False


def _is_duplicate_notification(key: str, cooldown_sec: float = 60.0) -> bool:
    """Cek cooldown deduplikasi notifikasi (default 60 detik, maks 500 entri)."""
    clean_key = (key or "").strip()
    if not clean_key:
        return False
    now = time.monotonic()
    # Bersihkan entri kedaluwarsa secara ringan bila mendekati kapasitas
    if len(_notifikasi_dedup) >= _WEBHOOK_DEDUP_MAX:
        expired = [k for k, ts in _notifikasi_dedup.items() if (now - ts) >= cooldown_sec]
        for k in expired:
            _notifikasi_dedup.pop(k, None)

    prev_ts = _notifikasi_dedup.get(clean_key)
    if prev_ts is not None and (now - prev_ts) < cooldown_sec:
        _notifikasi_dedup.move_to_end(clean_key)
        return True

    _notifikasi_dedup[clean_key] = now
    _notifikasi_dedup.move_to_end(clean_key)
    while len(_notifikasi_dedup) > _WEBHOOK_DEDUP_MAX:
        _notifikasi_dedup.popitem(last=False)
    return False


def reset_webhook_dedup_cache() -> None:
    """Reset cache deduplikasi webhook & gateway notifikasi (untuk unit test)."""
    _telegram_seen_updates.clear()
    _whatsapp_seen_messages.clear()
    _notifikasi_dedup.clear()


def _send_telegram_typing(token: str, chat_id: str) -> None:
    """Kirim indikator 'sedang mengetik...' ke Telegram secara best-effort (tidak menggagalkan webhook)."""
    try:
        requests.post(
            f"https://api.telegram.org/bot{token}/sendChatAction",
            json={"chat_id": chat_id, "action": "typing"},
            timeout=2,
        )
    except Exception:
        pass


def _build_telegram_action_inline_markup(
    intent_label: str,
    aksi_tombol: str | None = None,
) -> dict | None:
    """Bangun inline_keyboard URL kontekstual untuk balasan bot Telegram."""
    base_url = (WEB_APP_URL or "").strip().rstrip("/")
    if aksi_tombol == "website":
        if _is_public_https_url(base_url):
            return {
                "inline_keyboard": [
                    [{"text": "🏠 Buka Landing Page Kos", "url": base_url}],
                    [{"text": "🛏️ Lihat Katalog Kamar", "url": f"{base_url}/kamar"}],
                ]
            }
        return None
    if intent_label == "laporan":
        laporan_url = f"{base_url}/penghuni/lapor-kerusakan" if base_url else ""
        if _is_public_https_url(laporan_url):
            return {
                "inline_keyboard": [
                    [{"text": "🔧 Buka Form Lapor Kerusakan", "url": laporan_url}]
                ]
            }
        return None
    if intent_label == "tagihan":
        tagihan_url = f"{base_url}/penghuni/tagihan" if base_url else ""
        if _is_public_https_url(tagihan_url):
            return {
                "inline_keyboard": [
                    [{"text": "💳 Buka Menu Tagihan", "url": tagihan_url}]
                ]
            }
        return None
    if intent_label == "hubungi_pemilik":
        return {
            "inline_keyboard": [
                [{"text": "💬 Chat WhatsApp Pak Yusuf", "url": WHATSAPP_BASE_URL}]
            ]
        }
    return None


def _send_telegram_reply(
    token: str,
    chat_id: str,
    reply: str,
    preformatted_html: str | None = None,
    reply_markup: dict | None = None,
) -> None:
    """Kirim balasan ke Telegram Bot API secara sinkron melalui BackgroundTasks."""
    try:
        send_url = f"https://api.telegram.org/bot{token}/sendMessage"
        html_body = preformatted_html if preformatted_html is not None else format_telegram_html(reply)
        payload: dict = {
            "chat_id": chat_id,
            "text": html_body,
            "parse_mode": "HTML",
        }
        if reply_markup:
            payload["reply_markup"] = reply_markup
        resp = requests.post(
            send_url,
            json=payload,
            timeout=8,
        )
        status_code = getattr(resp, "status_code", None)
        if status_code == 400:
            resp = requests.post(
                send_url,
                json={"chat_id": chat_id, "text": reply},
                timeout=8,
            )
            status_code = getattr(resp, "status_code", None)
        if isinstance(status_code, int) and status_code != 200:
            logger.warning("Telegram sendMessage gagal (HTTP %s)", status_code)
    except Exception:
        logger.warning("Telegram sendMessage mengalami pengecualian jaringan.")


def _send_whatsapp_reply(
    api_version: str,
    phone_number_id: str,
    access_token: str,
    sender: str,
    reply: str,
) -> None:
    """Kirim balasan ke Meta WhatsApp Cloud API secara sinkron melalui BackgroundTasks."""
    try:
        resp = requests.post(
            f"https://graph.facebook.com/{api_version}/{phone_number_id}/messages",
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json",
            },
            json={
                "messaging_product": "whatsapp",
                "to": sender,
                "type": "text",
                "text": {"body": format_whatsapp_text(reply)},
            },
            timeout=8,
        )
        status_code = getattr(resp, "status_code", None)
        if isinstance(status_code, int) and status_code >= 400:
            logger.warning("WhatsApp Graph API gagal (HTTP %s)", status_code)
    except Exception:
        logger.warning("WhatsApp Graph API sendMessage mengalami pengecualian jaringan.")


def _dedup_clean_ids(raw_items: list[str], exclude_id: str = "") -> list[str]:
    excluded = str(exclude_id or "").strip()
    result: list[str] = []
    seen: set[str] = set()
    for item in raw_items:
        val = str(item or "").strip()
        if not val or val == excluded or val in seen:
            continue
        seen.add(val)
        result.append(val)
    return result


def _get_telegram_recipients_by_target(target: str, exclude_chat_id: str = "") -> list[str]:
    """Ambil daftar unik chat_id Telegram berdasarkan target (pemilik / penjaga / pemilik_dan_penjaga)."""
    raw: list[str] = []
    if target in ("pemilik", "pemilik_dan_penjaga") and TELEGRAM_CHAT_ID:
        raw.append(str(TELEGRAM_CHAT_ID))
    if target in ("penjaga", "pemilik_dan_penjaga") and TELEGRAM_GUARD_CHAT_IDS:
        raw.extend(str(TELEGRAM_GUARD_CHAT_IDS).split(","))
    return _dedup_clean_ids(raw, exclude_id=exclude_chat_id)


def _get_whatsapp_recipients_by_target(target: str) -> list[str]:
    """Ambil daftar unik nomor WhatsApp berdasarkan target (kosong jika kredensial WA Cloud API belum aktif)."""
    if not WHATSAPP_ACCESS_TOKEN or not WHATSAPP_PHONE_NUMBER_ID:
        return []
    raw: list[str] = []
    if target in ("pemilik", "pemilik_dan_penjaga") and WHATSAPP_OWNER_PHONE:
        raw.append(str(WHATSAPP_OWNER_PHONE))
    if target in ("penjaga", "pemilik_dan_penjaga") and WHATSAPP_GUARD_PHONES:
        raw.extend(str(WHATSAPP_GUARD_PHONES).split(","))
    return _dedup_clean_ids(raw)


def _get_emergency_telegram_recipients(exclude_chat_id: str = "") -> list[str]:
    """Gabungkan TELEGRAM_CHAT_ID (pemilik) + TELEGRAM_GUARD_CHAT_IDS secara unik, kecualikan exclude_chat_id."""
    return _get_telegram_recipients_by_target("pemilik_dan_penjaga", exclude_chat_id=exclude_chat_id)


WIB_TZ = timezone(timedelta(hours=7))
_BULAN_ID = ("Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des")


def _format_waktu_wib(dt: datetime | None = None) -> str:
    """Format stempel waktu lengkap sampai detik dalam zona WIB (mis. '12 Des 2026, 11:15:42 WIB')."""
    now_wib = (dt or datetime.now(WIB_TZ)).astimezone(WIB_TZ)
    bulan = _BULAN_ID[now_wib.month - 1]
    return f"{now_wib.day:02d} {bulan} {now_wib.year}, {now_wib.strftime('%H:%M:%S')} WIB"


def _ensure_wib_timestamp(pesan: str, dt: datetime | None = None) -> str:
    """Pastikan baris '• Waktu: ... WIB' selalu ada di baris pertama isi notifikasi."""
    isi = (pesan or "").strip()
    if "• Waktu:" in isi or "• <b>Waktu:</b>" in isi:
        return isi
    baris_waktu = f"• Waktu: {_format_waktu_wib(dt)}"
    return f"{baris_waktu}\n{isi}" if isi else baris_waktu


def _is_public_https_url(url: str) -> bool:
    """True hanya jika URL valid http(s) dengan host publik (bukan localhost/127.0.0.1)."""
    clean = (url or "").strip()
    if not clean:
        return False
    try:
        parsed = urlparse(clean)
    except Exception:
        return False
    if parsed.scheme.lower() not in ("http", "https"):
        return False
    host = (parsed.hostname or "").strip().lower()
    if not host or host in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        return False
    return True


def _build_telegram_inline_url_markup(
    url: str | None,
    label: str = "🔗 Buka di Website",
) -> dict | None:
    """Bangun reply_markup inline_keyboard Telegram hanya untuk URL publik valid."""
    if not url or not _is_public_https_url(url):
        return None
    return {"inline_keyboard": [[{"text": label, "url": url.strip()}]]}


def _build_full_web_url(tautan_path: str | None = None) -> str:
    """Gabungkan WEB_APP_URL dengan tautan_path yang diawali '/'."""
    path = (tautan_path or "").strip()
    base_url = (WEB_APP_URL or "").strip().rstrip("/")
    if path.startswith("/") and base_url:
        return f"{base_url}{path}"
    return ""


def _build_telegram_link_html(full_url: str, is_public_url: bool) -> str:
    """Susun blok tautan HTML penutup untuk notifikasi Telegram (hyperlink jika URL publik)."""
    if full_url and is_public_url:
        return f'\n\n🔗 <a href="{html.escape(full_url, quote=True)}">Buka di Website</a>'
    if full_url:
        return f"\n\nBuka di Website: {html.escape(full_url)}"
    return ""


_TG_TRAILING_LINK_RE = re.compile(r'(\n\n🔗 <a href="[^"]+">Buka di Website</a>)\s*$')
_PLAIN_TRAILING_LINK_RE = re.compile(r"\n\nBuka di Website: \S+\s*$")


def _build_safe_photo_caption_html(
    text_html: str,
    text_plain: str,
    limit: int = 1000,
) -> str:
    """Bangun caption HTML sendPhoto <= limit tanpa pernah memutus tag HTML atau entitas &amp;."""
    if len(text_html) <= limit:
        return text_html

    suffix = ""
    plain_body = (text_plain or "").strip()
    match = _TG_TRAILING_LINK_RE.search(text_html)
    if match:
        suffix = match.group(1)
        plain_body = _PLAIN_TRAILING_LINK_RE.sub("", plain_body).strip()

    ellipsis = "..."
    available = limit - len(suffix) - len(ellipsis)
    if available <= 0:
        suffix = ""
        available = max(limit - len(ellipsis), 0)

    raw_cut = plain_body[:available]
    escaped_cut = html.escape(raw_cut)
    while len(escaped_cut) > available and raw_cut:
        overflow = len(escaped_cut) - available
        step = max(overflow // 4, 1)
        raw_cut = raw_cut[:-step]
        escaped_cut = html.escape(raw_cut)

    return f"{escaped_cut.rstrip()}{ellipsis}{suffix}"


def _send_telegram_notification(
    token: str,
    chat_id: str,
    text_html: str,
    text_plain: str,
    foto_url: str | None = None,
    reply_markup: dict | None = None,
) -> None:
    """Kirim notifikasi Telegram (sendPhoto bila foto_url diisi, fallback otomatis ke sendMessage)."""
    clean_foto = (foto_url or "").strip()
    fallback_html = text_html
    fallback_plain = text_plain

    if clean_foto:
        try:
            safe_caption = _build_safe_photo_caption_html(text_html, text_plain, limit=1000)
            photo_payload: dict = {
                "chat_id": chat_id,
                "photo": clean_foto,
                "caption": safe_caption,
                "parse_mode": "HTML",
            }
            if reply_markup:
                photo_payload["reply_markup"] = reply_markup
            resp = requests.post(
                f"https://api.telegram.org/bot{token}/sendPhoto",
                json=photo_payload,
                timeout=10,
            )
            status_code = getattr(resp, "status_code", None)
            if status_code == 200 or not isinstance(status_code, int):
                return
            logger.warning("Telegram sendPhoto ke %s gagal (HTTP %s), fallback ke sendMessage", chat_id, status_code)
        except Exception:
            logger.warning("Telegram sendPhoto ke %s gagal karena jaringan, fallback ke sendMessage", chat_id)

        escaped_foto = html.escape(clean_foto, quote=True)
        fallback_html = f'{text_html}\n\n📸 Foto: <a href="{escaped_foto}">Lihat Foto</a>'
        fallback_plain = f"{text_plain}\n\nFoto: {clean_foto}"

    try:
        send_url = f"https://api.telegram.org/bot{token}/sendMessage"
        msg_payload: dict = {
            "chat_id": chat_id,
            "text": fallback_html,
            "parse_mode": "HTML",
        }
        if reply_markup:
            msg_payload["reply_markup"] = reply_markup
        resp = requests.post(send_url, json=msg_payload, timeout=8)
        status_code = getattr(resp, "status_code", None)
        if status_code == 400:
            resp = requests.post(
                send_url,
                json={"chat_id": chat_id, "text": fallback_plain},
                timeout=8,
            )
            status_code = getattr(resp, "status_code", None)
        if isinstance(status_code, int) and status_code != 200:
            logger.warning("Telegram sendMessage notifikasi ke %s gagal (HTTP %s)", chat_id, status_code)
    except Exception:
        logger.warning("Telegram sendMessage notifikasi ke %s mengalami pengecualian jaringan.", chat_id)


def _send_whatsapp_notification(
    api_version: str,
    phone_number_id: str,
    access_token: str,
    recipient: str,
    text_wa: str,
    foto_url: str | None = None,
) -> None:
    """Kirim notifikasi WhatsApp Cloud API (image bila foto_url diisi, fallback otomatis ke text)."""
    url = f"https://graph.facebook.com/{api_version}/{phone_number_id}/messages"
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
    }
    formatted_text = format_whatsapp_text(text_wa)
    clean_foto = (foto_url or "").strip()

    if clean_foto:
        try:
            resp = requests.post(
                url,
                headers=headers,
                json={
                    "messaging_product": "whatsapp",
                    "to": recipient,
                    "type": "image",
                    "image": {
                        "link": clean_foto,
                        "caption": formatted_text[:1000],
                    },
                },
                timeout=10,
            )
            status_code = getattr(resp, "status_code", None)
            if not isinstance(status_code, int) or status_code < 400:
                return
            logger.warning("WhatsApp image notification gagal (HTTP %s), fallback ke text", status_code)
        except Exception:
            logger.warning("WhatsApp image notification gagal karena jaringan, fallback ke text")
        formatted_text = f"{formatted_text}\n\nFoto: {clean_foto}"

    try:
        resp = requests.post(
            url,
            headers=headers,
            json={
                "messaging_product": "whatsapp",
                "to": recipient,
                "type": "text",
                "text": {"body": formatted_text},
            },
            timeout=8,
        )
        status_code = getattr(resp, "status_code", None)
        if isinstance(status_code, int) and status_code >= 400:
            logger.warning("WhatsApp Graph API gagal (HTTP %s)", status_code)
    except Exception:
        logger.warning("WhatsApp Graph API sendMessage notifikasi mengalami pengecualian jaringan.")


def _get_rag_cache_stats() -> dict:
    """Ambil statistik cache/LLM dari rag_engine secara aman (tahan terhadap None maupun mock)."""
    default = {
        "entries": 0,
        "hits": 0,
        "misses": 0,
        "hit_rate_pct": 0.0,
        "llm_calls": 0,
        "rejected_count": 0,
        "ttl_sec": 0.0,
    }
    if rag_engine is None:
        return default
    try:
        raw = rag_engine.get_cache_stats() if hasattr(rag_engine, "get_cache_stats") else None
        if isinstance(raw, dict):
            return {
                "entries": int(raw.get("entries", 0)),
                "hits": int(raw.get("hits", 0)),
                "misses": int(raw.get("misses", 0)),
                "hit_rate_pct": round(float(raw.get("hit_rate_pct", 0.0)), 1),
                "llm_calls": int(raw.get("llm_calls", 0)),
                "rejected_count": int(raw.get("rejected_count", 0)),
                "ttl_sec": float(raw.get("ttl_sec", 0.0)),
            }
    except Exception:
        pass
    try:
        cache_obj = getattr(rag_engine, "_response_cache", None)
        if isinstance(cache_obj, dict):
            default["entries"] = len(cache_obj)
    except Exception:
        pass
    return default


def _build_metrics_snapshot() -> dict:
    """Susun ringkasan metrik observabilitas live untuk GET /api/v1/metrics & perintah /status."""
    req_total = int(_metrics["requests_total"])
    avg_latency_ms = round(_metrics["total_latency_ms"] / req_total, 2) if req_total > 0 else 0.0
    endpoints_summary = {}
    for ep_path, ep_val in _metrics["endpoints"].items():
        cnt = int(ep_val["count"])
        endpoints_summary[ep_path] = {
            "count": cnt,
            "errors": int(ep_val["errors"]),
            "avg_ms": round(ep_val["total_ms"] / cnt, 2) if cnt > 0 else 0.0,
            "max_ms": round(float(ep_val["max_ms"]), 2),
        }

    rag_stats = _get_rag_cache_stats()
    chat_total = int(_metrics["chat_total"])
    chat_ditolak = int(_metrics["chat_ditolak"])
    ooc_rate_pct = round((chat_ditolak / chat_total) * 100.0, 1) if chat_total > 0 else 0.0

    urg_dict = dict(_metrics["laporan_urgensi"])
    return {
        "status": "ok",
        "waktu_wib": _format_waktu_wib(),
        "uptime_seconds": round(max(time.time() - _SERVICE_STARTED_AT, 0.0), 1),
        "requests_total": req_total,
        "errors_total": int(_metrics["errors_total"]),
        "avg_latency_ms": avg_latency_ms,
        "endpoints": endpoints_summary,
        "rag": {
            **rag_stats,
            "chat_endpoint_total": chat_total,
            "chat_endpoint_ditolak": chat_ditolak,
            "ooc_total": int(_metrics["chat_guard_ditolak"]) + int(rag_stats["rejected_count"]),
            "ooc_rate_pct": ooc_rate_pct,
        },
        "laporan": {
            "total": sum(urg_dict.values()),
            "urgensi": urg_dict,
            "perlu_ditinjau": int(_metrics["laporan_perlu_ditinjau"]),
        },
        "notifikasi": dict(_metrics["notifikasi"]),
    }


@app.get(
    "/api/v1/metrics",
    tags=["Sistem"],
    dependencies=[Depends(verify_api_key)],
    summary="Metrik observabilitas live AI Service (latensi, cache hit rate, OOC, distribusi urgensi)",
)
def get_service_metrics():
    """Kembalikan metrik observabilitas live AI Service dari memori (wajib X-API-Key saat aktif)."""
    return _build_metrics_snapshot()


def _build_admin_status_message() -> str:
    """Bangun laporan kesehatan & observabilitas live untuk perintah admin /status di Telegram."""
    models_loaded, rag_ready, faq_count = _get_runtime_health_summary()

    snap = _build_metrics_snapshot()
    uptime_str = _format_uptime(snap["uptime_seconds"])
    rag_s = snap["rag"]
    lap_s = snap["laporan"]
    urg_s = lap_s["urgensi"]
    ooc_total = int(rag_s["ooc_total"])

    return (
        "STATUS ALHAMRA AI SERVICE\n\n"
        f"• Waktu: {snap['waktu_wib']}\n"
        f"• Status Layanan: AKTIF (Uptime: {uptime_str})\n"
        f"• Model ML (4 model): {'Terpasang' if models_loaded else 'Belum lengkap'}\n"
        f"• Chatbot RAG: {'Siap' if rag_ready else 'Tidak aktif'} ({faq_count} FAQ terindeks)\n"
        f"• Model Gemini: {DEFAULT_GEMINI_MODEL}\n"
        f"• TTL Cache RAG: {rag_s['entries']} entri | Hit Rate: {rag_s['hit_rate_pct']}% "
        f"({rag_s['hits']} hit / {rag_s['misses']} miss) | Gemini: {rag_s['llm_calls']}x\n"
        f"• Traffic AI: {snap['requests_total']} req (Rata-rata: {snap['avg_latency_ms']} ms | Ditolak/OOC: {ooc_total})\n"
        f"• Urgensi Laporan: Tinggi {urg_s['tinggi']} | Sedang {urg_s['sedang']} | Rendah {urg_s['rendah']} "
        f"(Tinjau: {lap_s['perlu_ditinjau']})"
    )


def _send_owner_emergency_alert(
    sumber_kanal: str,
    teks_laporan: str,
    ringkasan: dict,
    exclude_chat_id: str = "",
) -> None:
    """Kirim alert darurat ke Telegram & WhatsApp (jika aktif) milik pemilik & penjaga via BackgroundTasks."""
    tg_recipients = (
        _get_emergency_telegram_recipients(exclude_chat_id=exclude_chat_id)
        if TELEGRAM_TOKEN
        else []
    )
    wa_recipients = _get_whatsapp_recipients_by_target("pemilik_dan_penjaga")
    if not tg_recipients and not wa_recipients:
        return

    waktu_wib = _format_waktu_wib()
    kategori = str((ringkasan or {}).get("kategori", "lainnya")).capitalize()
    urgensi = str((ringkasan or {}).get("urgensi", "tinggi")).upper()
    keyakinan_pct = round(float((ringkasan or {}).get("keyakinan", 0.0)) * 100)
    cuplikan = teks_laporan[:500]
    tautan_perbaikan = _build_full_web_url("/pemilik/perbaikan")
    is_public_url = _is_public_https_url(tautan_perbaikan)
    reply_markup = _build_telegram_inline_url_markup(tautan_perbaikan)

    if tg_recipients:
        tautan_html = _build_telegram_link_html(tautan_perbaikan, is_public_url)

        pesan_html = (
            "<b>ALERT DARURAT — Kos Putri Alhamra</b>\n\n"
            f"• <b>Waktu:</b> {html.escape(waktu_wib)}\n"
            f"• <b>Kanal:</b> {html.escape(sumber_kanal)}\n"
            f"• <b>Kategori:</b> {html.escape(kategori)}\n"
            f"• <b>Urgensi:</b> {html.escape(urgensi)} ({keyakinan_pct}%)\n"
            f"• <b>Laporan:</b> {html.escape(cuplikan)}\n\n"
            "Mohon segera ditindaklanjuti bersama penjaga kos."
            f"{tautan_html}"
        )
        tautan_plain = f"\n\nBuka di Website: {tautan_perbaikan}" if tautan_perbaikan else ""
        pesan_plain = (
            "ALERT DARURAT — Kos Putri Alhamra\n\n"
            f"• Waktu: {waktu_wib}\n"
            f"• Kanal: {sumber_kanal}\n"
            f"• Kategori: {kategori}\n"
            f"• Urgensi: {urgensi} ({keyakinan_pct}%)\n"
            f"• Laporan: {cuplikan}\n\n"
            "Mohon segera ditindaklanjuti bersama penjaga kos."
            f"{tautan_plain}"
        )
        for recipient_id in tg_recipients:
            _send_telegram_notification(
                TELEGRAM_TOKEN,
                recipient_id,
                pesan_html,
                pesan_plain,
                foto_url=None,
                reply_markup=reply_markup,
            )

    if wa_recipients:
        tautan_wa = f"\n\nBuka di Website: {tautan_perbaikan}" if tautan_perbaikan else ""
        pesan_wa = (
            "*ALERT DARURAT — Kos Putri Alhamra*\n\n"
            f"• Waktu: {waktu_wib}\n"
            f"• Kanal: {sumber_kanal}\n"
            f"• Kategori: {kategori}\n"
            f"• Urgensi: {urgensi} ({keyakinan_pct}%)\n"
            f"• Laporan: {cuplikan}\n\n"
            "Mohon segera ditindaklanjuti bersama penjaga kos."
            f"{tautan_wa}"
        )
        for phone in wa_recipients:
            _send_whatsapp_notification(
                WHATSAPP_API_VERSION,
                WHATSAPP_PHONE_NUMBER_ID,
                WHATSAPP_ACCESS_TOKEN,
                phone,
                pesan_wa,
                foto_url=None,
            )


@app.post(
    "/api/v1/notifikasi/kirim",
    response_model=NotifikasiResponse,
    tags=["Integrasi"],
    dependencies=[Depends(verify_api_key)],
    summary="Kirim notifikasi proaktif ke Telegram & WhatsApp pemilik/penjaga",
)
async def kirim_notifikasi_kanal(body: NotifikasiRequest, background_tasks: BackgroundTasks):
    """Gateway notifikasi terpusat non-blocking untuk event website (darurat, bayar, retensi, umum)."""
    judul = body.judul.strip()
    pesan_berwaktu = _ensure_wib_timestamp(body.pesan)
    full_url = _build_full_web_url(body.tautan_path)
    is_public_url = _is_public_https_url(full_url)
    reply_markup = _build_telegram_inline_url_markup(full_url)

    dedup_key = (body.kunci_dedup or "").strip()
    if not dedup_key:
        raw_key = f"{body.jenis}|{body.target}|{judul}|{body.pesan.strip()}"
        dedup_key = hashlib.sha256(raw_key.encode("utf-8")).hexdigest()

    if _is_duplicate_notification(dedup_key, cooldown_sec=60.0):
        _metrics["notifikasi"]["duplikat"] += 1
        return NotifikasiResponse(
            ok=True,
            terkirim_telegram=0,
            terkirim_whatsapp=0,
            duplikat=True,
        )

    tg_recips = _get_telegram_recipients_by_target(body.target) if TELEGRAM_TOKEN else []
    wa_recips = _get_whatsapp_recipients_by_target(body.target)
    _metrics["notifikasi"]["telegram"] += len(tg_recips)
    _metrics["notifikasi"]["whatsapp"] += len(wa_recips)

    isi_plain = f"{pesan_berwaktu}\n\nBuka di Website: {full_url}" if full_url else pesan_berwaktu
    plain_text = f"{judul}\n\n{isi_plain}"

    tg_body_html = format_telegram_html(pesan_berwaktu)
    tg_link_html = _build_telegram_link_html(full_url, is_public_url)
    tg_html = f"<b>{html.escape(judul)}</b>\n\n{tg_body_html}{tg_link_html}"

    for cid in tg_recips:
        background_tasks.add_task(
            _send_telegram_notification,
            TELEGRAM_TOKEN,
            cid,
            tg_html,
            plain_text,
            body.foto_url,
            reply_markup,
        )

    wa_text = f"*{judul}*\n\n{isi_plain}"
    for phone in wa_recips:
        background_tasks.add_task(
            _send_whatsapp_notification,
            WHATSAPP_API_VERSION,
            WHATSAPP_PHONE_NUMBER_ID,
            WHATSAPP_ACCESS_TOKEN,
            phone,
            wa_text,
            body.foto_url,
        )

    return NotifikasiResponse(
        ok=True,
        terkirim_telegram=len(tg_recips),
        terkirim_whatsapp=len(wa_recips),
        duplikat=False,
    )


@app.post("/api/v1/webhook_telegram", tags=["Integrasi"])
async def telegram_webhook(request: Request, background_tasks: BackgroundTasks):
    """Webhook bot Telegram menggunakan router percakapan bersama (SQk).

    Body contoh:
      {"update_id": 123, "message": {"chat": {"id": 42}, "text": "Halo"}}
    """
    if not TELEGRAM_TOKEN:
        raise HTTPException(
            status_code=503,
            detail={"kode": "TELEGRAM_TIDAK_KONFIGURASI", "pesan": "Set TELEGRAM_BOT_TOKEN di env."},
        )

    if TELEGRAM_WEBHOOK_SECRET:
        secret_hdr = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
        if not hmac.compare_digest(secret_hdr, TELEGRAM_WEBHOOK_SECRET):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"kode": "VERIFIKASI_WEBHOOK_GAGAL", "pesan": "Secret token Telegram tidak valid."},
            )

    try:
        payload = await request.json()
        if _is_duplicate_webhook_id(_telegram_seen_updates, payload.get("update_id")):
            return {"ok": True, "duplikat": True}

        msg = payload.get("message") or {}
        chat_obj = msg.get("chat") or {}
        raw_chat_id = chat_obj.get("id")
        chat_id = str(raw_chat_id if raw_chat_id is not None else TELEGRAM_CHAT_ID).strip()
        chat_type = str(chat_obj.get("type") or "private").strip().lower()
        is_private_chat = chat_type == "private"
        text = (msg.get("text") or msg.get("caption") or "").strip()[:2000]
        if not text:
            return {"ok": True, "balasan": "Pesan kosong diabaikan."}

        hasil = None
        reply_markup = None
        if text.lower().startswith("/status"):
            admin_ids = set(_get_telegram_recipients_by_target("pemilik_dan_penjaga"))
            if chat_id and chat_id in admin_ids:
                intent_label = "admin_status"
                reply = _build_admin_status_message()
            else:
                intent_label = "command"
                reply = TELEGRAM_WELCOME_MESSAGE
                reply_markup = TELEGRAM_REPLY_KEYBOARD if is_private_chat else None
        elif text.lower().startswith(("/start", "/help", "/menu")):
            intent_label = "command"
            reply = TELEGRAM_WELCOME_MESSAGE
            reply_markup = TELEGRAM_REPLY_KEYBOARD if is_private_chat else None
        else:
            typing_task = None
            if chat_id:
                typing_task = asyncio.create_task(
                    run_in_threadpool(_send_telegram_typing, TELEGRAM_TOKEN, chat_id)
                )
            try:
                hasil = await run_in_threadpool(
                    proses_pesan_kanal,
                    teks=text,
                    intent_fn=lambda t: classify_intent(IntentRequest(teks=t)),
                    rag_engine=rag_engine,
                    ambang_keyakinan=AMBANG_KEYAKINAN,
                    web_app_url=WEB_APP_URL,
                    laporan_fn=lambda t: classify_laporan(LaporanRequest(teks=t)),
                )
            finally:
                if typing_task is not None:
                    try:
                        await typing_task
                    except Exception:
                        pass
            intent_label = hasil["intent"]
            reply = hasil["balasan"]
            reply_markup = _build_telegram_action_inline_markup(
                intent_label,
                hasil.get("aksi_tombol"),
            )

        # Jadwalkan pengiriman balasan ke Telegram tanpa memblokir event loop
        if chat_id:
            background_tasks.add_task(
                _send_telegram_reply,
                TELEGRAM_TOKEN,
                chat_id,
                reply,
                None,
                reply_markup,
            )

        # Alert darurat otomatis ke Telegram & WA pemilik+penjaga (hindari kirim dobel ke chat_id pengirim)
        has_tg_alert_target = bool(
            TELEGRAM_TOKEN and _get_emergency_telegram_recipients(exclude_chat_id=chat_id)
        )
        has_wa_alert_target = bool(_get_whatsapp_recipients_by_target("pemilik_dan_penjaga"))
        if hasil and hasil.get("darurat") and (has_tg_alert_target or has_wa_alert_target):
            background_tasks.add_task(
                _send_owner_emergency_alert,
                "Telegram",
                text,
                hasil.get("ringkasan_laporan") or {},
                chat_id,
            )

        return {"ok": True, "intent": intent_label, "balasan": reply}
    except Exception as exc:
        logger.warning("Telegram webhook gagal: %s", exc)
        return {"ok": False, "error": str(exc)}


@app.get("/api/v1/webhook_whatsapp", tags=["Integrasi"])
def whatsapp_verify(
    hub_mode: str = Query(default="", alias="hub.mode"),
    hub_verify_token: str = Query(default="", alias="hub.verify_token"),
    hub_challenge: str = Query(default="", alias="hub.challenge"),
):
    """Verifikasi webhook Meta WhatsApp Cloud API (hub.challenge)."""
    if WHATSAPP_VERIFY_TOKEN and hub_mode == "subscribe" and hub_verify_token == WHATSAPP_VERIFY_TOKEN:
        return PlainTextResponse(content=hub_challenge, status_code=200)
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={"kode": "VERIFIKASI_WEBHOOK_GAGAL", "pesan": "Verify token WhatsApp tidak valid."},
    )


@app.post("/api/v1/webhook_whatsapp", tags=["Integrasi"])
async def whatsapp_webhook(request: Request, background_tasks: BackgroundTasks):
    """Webhook pesan masuk Meta WhatsApp Cloud API menggunakan router percakapan bersama (SQk)."""
    raw_body = await request.body()
    if WHATSAPP_APP_SECRET:
        expected_sig = "sha256=" + hmac.new(
            WHATSAPP_APP_SECRET.encode("utf-8"),
            raw_body,
            hashlib.sha256,
        ).hexdigest()
        sig_hdr = request.headers.get("X-Hub-Signature-256", "")
        if not hmac.compare_digest(sig_hdr, expected_sig):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"kode": "VERIFIKASI_WEBHOOK_GAGAL", "pesan": "Signature WhatsApp tidak valid."},
            )

    try:
        payload = json.loads(raw_body.decode("utf-8")) if raw_body else {}
        entries = payload.get("entry") or []
        changes = (entries[0].get("changes") or []) if entries and isinstance(entries[0], dict) else []
        value = (changes[0].get("value") or {}) if changes and isinstance(changes[0], dict) else {}
        messages = value.get("messages") or []

        if not messages:
            return {"ok": True, "diabaikan": True}

        msg = messages[0] if isinstance(messages[0], dict) else {}
        text = (
            (msg.get("text") or {}).get("body")
            or (msg.get("image") or {}).get("caption")
            or ""
        ).strip()[:2000]
        if not text:
            return {"ok": True, "diabaikan": True}

        if _is_duplicate_webhook_id(_whatsapp_seen_messages, msg.get("id")):
            return {"ok": True, "duplikat": True}

        hasil = await run_in_threadpool(
            proses_pesan_kanal,
            teks=text,
            intent_fn=lambda t: classify_intent(IntentRequest(teks=t)),
            rag_engine=rag_engine,
            ambang_keyakinan=AMBANG_KEYAKINAN,
            web_app_url=WEB_APP_URL,
            laporan_fn=lambda t: classify_laporan(LaporanRequest(teks=t)),
        )
        reply = hasil["balasan"]
        sender = str(msg.get("from") or "").strip()

        if WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID and sender:
            background_tasks.add_task(
                _send_whatsapp_reply,
                WHATSAPP_API_VERSION,
                WHATSAPP_PHONE_NUMBER_ID,
                WHATSAPP_ACCESS_TOKEN,
                sender,
                reply,
            )

        has_tg_alert_target = bool(TELEGRAM_TOKEN and _get_emergency_telegram_recipients())
        has_wa_alert_target = bool(_get_whatsapp_recipients_by_target("pemilik_dan_penjaga"))
        if hasil.get("darurat") and (has_tg_alert_target or has_wa_alert_target):
            background_tasks.add_task(
                _send_owner_emergency_alert,
                "WhatsApp",
                text,
                hasil.get("ringkasan_laporan") or {},
            )

        return {"ok": True, "intent": hasil["intent"], "balasan": reply}
    except Exception as exc:
        logger.warning("WhatsApp webhook gagal: %s", exc)
        return {"ok": False, "error": str(exc)}


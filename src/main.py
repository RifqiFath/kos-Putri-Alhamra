"""FastAPI application for Alhamra AI inference."""

import json
import logging
import os
from datetime import datetime, timezone

import pandas as pd
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from joblib import load

# ---------- Logging ----------
logging.basicConfig(level=logging.INFO, format="%(levelname)s | %(name)s | %(message)s")
logger = logging.getLogger("alhamra-ai")

# ---------- Simple in‑memory rate‑limit ----------
# {ip: {"count": int, "first_ts": float}}
_rate_limit: dict = {}
RATE_LIMIT_COUNT = 10          # max request per window
RATE_LIMIT_WINDOW = 60         # seconds

async def _rate_limit_middleware(request: Request, call_next):
    """Simple per‑IP rate limiter; attaches `x-ratelimit-remaining` header."""
    client = request.client
    ip = client.host if client else "127.0.0.1"
    now = datetime.now().timestamp()
    entry = _rate_limit.get(ip)
    if entry:
        if now - entry["first_ts"] > RATE_LIMIT_WINDOW:
            # window expired, reset
            _rate_limit[ip] = {"count": 1, "first_ts": now}
        else:
            if entry["count"] >= RATE_LIMIT_COUNT:
                return JSONResponse(
                    status_code=429,
                    content={"error": {"kode": "KUOTA_HABIS", "pesan": "Terlalu banyak request, coba lagi nanti."}},
                )
            entry["count"] += 1
    else:
        _rate_limit[ip] = {"count": 1, "first_ts": now}
    response = await call_next(request)
    # add remaining info (simple estimate)
    response.headers["x-ratelimit-remaining"] = str(max(RATE_LIMIT_COUNT - _rate_limit.get(ip, {}).get("count", 0), 0))
    return response

load_dotenv()

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models")
API_KEY = os.getenv("AI_API_KEY", "")
AMBANG_KEYAKINAN = float(os.getenv("AI_AMBANG_KEYAKINAN", "0.7"))

app = FastAPI(
    title="Alhamra AI Service",
    description="Microservice AI untuk Kos Putri Alhamra — klasifikasi laporan, intent, dan chatbot RAG.",
    version="1.0.0",
)

# CORS — batasi via env ALLOWED_ORIGINS (default: semua, untuk dev)
_origins = os.getenv("ALLOWED_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _origins if o.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# ---------- Rate limit middleware ----------
app.middleware("http")(_rate_limit_middleware)

from src.preprocess import Preprocessor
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
    PrediksiRequest,
    PrediksiResponse,
)

# CORS — batasi via env ALLOWED_ORIGINS (default: semua, untuk dev)
_origins = os.getenv("ALLOWED_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _origins if o.strip()],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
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


def load_models():
    global laporan_vec, laporan_kat_clf, laporan_urg_clf, intent_vec, intent_clf, prediksi_clf, rag_engine, metadata
    try:
        laporan_vec = load(os.path.join(MODEL_DIR, "vectorizer.joblib"))
        laporan_kat_clf = load(os.path.join(MODEL_DIR, "laporan_kategori.joblib"))
        laporan_urg_clf = load(os.path.join(MODEL_DIR, "laporan_urgensi.joblib"))
        intent_vec = load(os.path.join(MODEL_DIR, "intent_vectorizer.joblib"))
        intent_clf = load(os.path.join(MODEL_DIR, "intent.joblib"))
        prediksi_clf = load(os.path.join(MODEL_DIR, "prediksi.joblib"))
        
        # Inisialisasi & index FAQ RAG (lazy)
        try:
            from src.rag.engine import RAGEngine
            rag_engine = RAGEngine()
            rag_engine.vs.add_documents_from_json(os.path.join(os.path.dirname(MODEL_DIR), "data", "faq.json"))
        except Exception as exc:
            logger.warning("RAG engine tidak tersedia: %s", exc)
            rag_engine = None

        with open(os.path.join(MODEL_DIR, "metadata.json"), "r", encoding="utf-8") as f:
            metadata = json.load(f)
    except Exception as exc:
        raise RuntimeError(f"Gagal memuat model: {exc}") from exc


@app.on_event("startup")
def startup():
    load_models()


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
        "Format request tidak sesuai. Pastikan field 'teks' berisi teks yang valid.",
    )


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, dict) and "kode" in detail:
        return _error(exc.status_code, detail["kode"], detail.get("pesan", "Terjadi kesalahan."))
    return _error(exc.status_code, "LAYANAN_AI_GAGAL", str(detail))


# ---------- Auth ----------

def verify_api_key(request: Request):
    """Cek header X-API-Key. Lewati bila AI_API_KEY belum diset (mode dev)."""
    if not API_KEY:
        return
    key = request.headers.get("X-API-Key")
    if key != API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"kode": "KUNCI_TIDAK_VALID", "pesan": "API key salah atau tidak ada."},
        )


# ---------- Endpoints ----------

@app.get("/health", response_model=HealthResponse, tags=["System"])
def health():
    return HealthResponse(status="ok", timestamp=datetime.now(timezone.utc).isoformat())


@app.post(
    "/api/v1/laporan",
    response_model=LaporanResponse,
    tags=["Klasifikasi"],
    dependencies=[Depends(verify_api_key)],
    summary="Klasifikasi laporan kerusakan",
)
def classify_laporan(body: LaporanRequest):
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

    return LaporanResponse(
        kategori=kategori,
        urgensi=urgensi,
        keyakinan=keyakinan,
        perlu_ditinjau=keyakinan < AMBANG_KEYAKINAN,
        versi_model=metadata.get("version", "laporan-v1"),
    )


@app.post(
    "/api/v1/intent",
    response_model=IntentResponse,
    tags=["Klasifikasi"],
    dependencies=[Depends(verify_api_key)],
    summary="Klasifikasi intent pesan",
)
def classify_intent(body: IntentRequest):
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

    rows = []
    for p in body.penghuni:
        rows.append({
            "id": p.id,
            "tipe_kamar": p.tipe_kamar,
            "durasi_hunian_bulan": p.durasi_hunian,
            "telat_bayar": p.telat_bayar,
            "rata_hari_telat": 0,  # Default jika tidak ada
            "jumlah_laporan": p.total_keluhan,
            "rata_hari_penyelesaian": 0, # Default
            "sisa_hari_kontrak": p.sisa_hari_kontrak,
            "harga_sewa": p.harga_sewa,
            "jumlah_perpanjangan_sebelumnya": p.jumlah_perpanjangan_sebelumnya,
        })

    df = pd.DataFrame(rows)
    probs = prediksi_clf.predict_proba(df)[:, 1]  # 1 = ya perpanjang

    results = []
    for i, p in enumerate(body.penghuni):
        skor = round(float(probs[i]), 4)
        # Risiko tinggi = tidak memperpanjang (skor rendah)
        risiko_skor = 1.0 - skor
        if risiko_skor >= 0.7:
            label = "tinggi"
        elif risiko_skor >= 0.4:
            label = "sedang"
        else:
            label = "rendah"

        results.append(HasilPrediksi(
            id=p.id,
            skor_risiko=risiko_skor,
            risiko=label,
            perlu_ditinjau=label in ["tinggi", "sedang"],
            data_lengkap=True,
        ))

    return PrediksiResponse(
        hasil=results,
        versi_model="prediksi-v1",
    )


@app.post(
    "/api/v1/chat",
    response_model=ChatResponse,
    tags=["Chatbot RAG"],
    dependencies=[Depends(verify_api_key)],
    summary="Chatbot Tanya Jawab Berbasis RAG",
)
def chat_rag(body: ChatRequest):
    if not rag_engine:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"kode": "LAYANAN_AI_GAGAL", "pesan": "Modul RAG belum diinisialisasi."},
        )
    try:
        res = rag_engine.generate_response(body.pesan)
        return ChatResponse(
            jawaban=res["jawaban"],
            sumber=res["sumber"],
            ditolak=res["ditolak"],
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={"kode": "LAYANAN_AI_GAGAL", "pesan": f"Gagal menghasilkan respons: {exc}"},
        )


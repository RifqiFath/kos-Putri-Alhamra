"""Pydantic schemas sesuai docs/api-contract.md."""

from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


# ---------- Laporan ----------

class LaporanRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"teks": "Keran air di kamar mandi kamar A-05 bocor deras sejak pagi"}
            ]
        }
    )

    teks: str = Field(..., min_length=1, max_length=5000, description="Teks laporan kerusakan")

    @field_validator("teks")
    @classmethod
    def teks_tidak_kosong(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("teks tidak boleh kosong")
        return v


class LaporanResponse(BaseModel):
    kategori: str = Field(..., description="air|listrik|furnitur|kebersihan|lainnya")
    urgensi: str = Field(..., description="rendah|sedang|tinggi")
    keyakinan: float = Field(..., ge=0.0, le=1.0)
    perlu_ditinjau: bool
    versi_model: str
    alasan: Optional[str] = None


# ---------- Intent ----------

class IntentRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"teks": "Berapa harga sewa kamar sendiri per bulan?"}
            ]
        }
    )

    teks: str = Field(..., min_length=1, max_length=5000, description="Teks pesan pengguna")

    @field_validator("teks")
    @classmethod
    def teks_tidak_kosong(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("teks tidak boleh kosong")
        return v


class IntentResponse(BaseModel):
    intent: str = Field(..., description="info_kos|laporan|tagihan|hubungi_pemilik|luar_konteks")
    keyakinan: float = Field(..., ge=0.0, le=1.0)
    perlu_klarifikasi: bool


# ---------- Chat ----------

class ChatRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "pesan": "Apakah harga sewa kamar sudah termasuk air dan listrik?",
                    "riwayat": [
                        {"peran": "pengguna", "teks": "Berapa harga kamar sendiri?"},
                        {"peran": "asisten", "teks": "Harga kamar Non-AC tipe sendiri Rp800.000 per bulan."},
                    ],
                }
            ]
        }
    )

    pesan: str = Field(..., min_length=1, max_length=2000)
    riwayat: List[dict] = Field(default_factory=list)
    konteks_dinamis: Optional[str] = Field(default=None, max_length=1500)

    @field_validator("pesan")
    @classmethod
    def pesan_tidak_kosong(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("pesan tidak boleh kosong")
        return v


class ChatResponse(BaseModel):
    jawaban: str
    sumber: List[str]
    ditolak: bool


# ---------- Prediksi ----------

class PenghuniPrediksi(BaseModel):
    id: str
    durasi_hunian: Optional[int] = None
    telat_bayar: Optional[int] = None
    total_keluhan: Optional[int] = None
    sisa_hari_kontrak: Optional[int] = None
    rata_hari_telat: Optional[float] = 0.0
    rata_hari_penyelesaian: Optional[float] = 0.0
    tipe_kamar: Optional[str] = "NonAC"
    harga_sewa: Optional[float] = 800000.0
    jumlah_perpanjangan_sebelumnya: Optional[int] = 0
    skema_harga: Optional[str] = "lama"
    periode_bayar_bulan: Optional[int] = 1
    tambah_ac: Optional[int] = 0


class PrediksiRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "penghuni": [
                        {
                            "id": "P-001",
                            "durasi_hunian": 10,
                            "telat_bayar": 2,
                            "total_keluhan": 3,
                            "sisa_hari_kontrak": 21,
                            "rata_hari_telat": 3.5,
                            "rata_hari_penyelesaian": 2.0,
                            "tipe_kamar": "AC",
                            "harga_sewa": 1300000,
                            "jumlah_perpanjangan_sebelumnya": 1,
                        }
                    ]
                }
            ]
        }
    )

    penghuni: List[PenghuniPrediksi] = Field(..., min_length=1, max_length=100)


class HasilPrediksi(BaseModel):
    id: str
    skor_risiko: Optional[float] = None
    risiko: str
    perlu_ditinjau: bool
    data_lengkap: bool
    faktor_risiko: List[str] = Field(default_factory=list)


class PrediksiResponse(BaseModel):
    hasil: List[HasilPrediksi]
    versi_model: str


# ---------- Health ----------

class HealthResponse(BaseModel):
    status: str
    timestamp: str
    models_loaded: bool = False
    rag_ready: bool = False
    faq_count: int = 0
    gemini_model: str = ""


# ---------- Notifikasi Gateway ----------

class NotifikasiRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "jenis": "laporan_darurat",
                    "target": "pemilik_dan_penjaga",
                    "judul": "🚨 ALERT DARURAT — Kos Putri Alhamra",
                    "pesan": "• Sumber: Website\n• Kamar: Kamar A-04\n• Kategori: Listrik\n• Urgensi: TINGGI (95%)",
                    "tautan_path": "/pemilik/perbaikan",
                    "kunci_dedup": "laporan-darurat-42",
                }
            ]
        }
    )

    jenis: Literal["laporan_darurat", "pembayaran_baru", "ringkasan_retensi", "umum"] = "umum"
    target: Literal["pemilik", "penjaga", "pemilik_dan_penjaga"] = "pemilik"
    judul: str = Field(..., min_length=1, max_length=200)
    pesan: str = Field(..., min_length=1, max_length=2500)
    tautan_path: Optional[str] = Field(default=None, max_length=200)
    kunci_dedup: Optional[str] = Field(default=None, max_length=120)
    foto_url: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("judul", "pesan")
    @classmethod
    def teks_notifikasi_tidak_kosong(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("judul dan pesan notifikasi tidak boleh kosong")
        return v

    @field_validator("foto_url")
    @classmethod
    def validasi_foto_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        clean = v.strip()
        if not clean:
            return None
        if not clean.lower().startswith(("http://", "https://")):
            raise ValueError("foto_url harus diawali http:// atau https://")
        return clean


class NotifikasiResponse(BaseModel):
    ok: bool
    terkirim_telegram: int
    terkirim_whatsapp: int
    duplikat: bool = False


# ---------- Error ----------

class ErrorBody(BaseModel):
    kode: str
    pesan: str


class ErrorResponse(BaseModel):
    error: ErrorBody
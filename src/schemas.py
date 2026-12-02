"""Pydantic schemas sesuai docs/api-contract.md."""

from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


# ---------- Laporan ----------

class LaporanRequest(BaseModel):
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


# ---------- Intent ----------

class IntentRequest(BaseModel):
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
    pesan: str = Field(..., min_length=1, max_length=2000)
    riwayat: List[dict] = Field(default_factory=list)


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


class PrediksiRequest(BaseModel):
    penghuni: List[PenghuniPrediksi] = Field(..., min_length=1, max_length=100)


class HasilPrediksi(BaseModel):
    id: str
    skor_risiko: Optional[float] = None
    risiko: str
    perlu_ditinjau: bool
    data_lengkap: bool


class PrediksiResponse(BaseModel):
    hasil: List[HasilPrediksi]
    versi_model: str


# ---------- Health ----------

class HealthResponse(BaseModel):
    status: str
    timestamp: str


# ---------- Error ----------

class ErrorBody(BaseModel):
    kode: str
    pesan: str


class ErrorResponse(BaseModel):
    error: ErrorBody
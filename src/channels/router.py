"""Router percakapan bersama untuk kanal Telegram & WhatsApp Cloud API (SQk)."""

import html
import re
from urllib.parse import quote

from src.rag.engine import WHATSAPP_BASE_URL, build_whatsapp_fallback

WHATSAPP_DISPLAY_NUMBER = "+62 813-7195-8826"
_MENU_CHOICE_RE = re.compile(r"^(?:no\.?|nomor|pilihan|menu)?\s*([1-4])$", flags=re.IGNORECASE)
_MENU_INTENT_MAP = {
    "2": "laporan",
    "3": "tagihan",
    "4": "hubungi_pemilik",
}


def _extract_intent(res) -> tuple[str, float]:
    if isinstance(res, dict):
        return str(res.get("intent", "luar_konteks")), float(res.get("keyakinan", 0.0))
    return str(res.intent), float(res.keyakinan)


def proses_pesan_kanal(
    teks: str,
    intent_fn,
    rag_engine=None,
    ambang_keyakinan: float = 0.7,
    web_app_url: str = "",
) -> dict:
    """Klasifikasikan intent pesan dari kanal eksternal dan arahkan ke balasan yang sesuai."""
    bersih = (teks or "").strip()
    base_url = (web_app_url or "").strip().rstrip("/")
    wa_link = f"{WHATSAPP_BASE_URL}?text={quote(f'Halo Pak Yusuf, {bersih}'.strip())}"

    menu_match = _MENU_CHOICE_RE.match(bersih)
    if menu_match:
        pilihan = menu_match.group(1)
        if pilihan == "1":
            return {
                "intent": "info_kos",
                "keyakinan": 1.0,
                "balasan": (
                    "Silakan ketik langsung pertanyaan seputar Kos Putri Alhamra yang ingin Anda ketahui!\n"
                    "Contohnya:\n"
                    "- Harga kamar baru/lama & kamar AC/Non-AC\n"
                    "- Diskon bayar beberapa bulan sekaligus\n"
                    "- Alamat lengkap & lokasi dekat kampus\n"
                    "- Fasilitas kamar, WiFi, parkir, jam malam, & aturan kos"
                ),
                "ditolak": False,
            }
        intent = _MENU_INTENT_MAP[pilihan]
        keyakinan = 1.0
    else:
        intent_res = intent_fn(bersih)
        intent, keyakinan = _extract_intent(intent_res)

    if keyakinan < ambang_keyakinan:
        if rag_engine is not None and intent != "luar_konteks":
            try:
                chat_res = rag_engine.generate_response(bersih)
                if not chat_res.get("ditolak", False):
                    return {
                        "intent": "info_kos",
                        "keyakinan": round(keyakinan, 4),
                        "balasan": chat_res["jawaban"],
                        "ditolak": False,
                    }
            except Exception:
                pass
        return {
            "intent": intent,
            "keyakinan": round(keyakinan, 4),
            "balasan": (
                "Maaf, saya belum yakin maksud pesan Anda. Silakan pilih atau perjelas topik berikut:\n"
                "1. Info Kos (harga, fasilitas, lokasi, peraturan)\n"
                "2. Laporan Kerusakan fasilitas kamar\n"
                "3. Tagihan & bukti pembayaran bulanan\n"
                f"4. Hubungi Pengelola (Pak Yusuf via WhatsApp {WHATSAPP_DISPLAY_NUMBER}: {wa_link})"
            ),
            "ditolak": False,
        }

    if intent == "info_kos":
        if rag_engine is not None:
            try:
                chat_res = rag_engine.generate_response(bersih)
                return {
                    "intent": intent,
                    "keyakinan": round(keyakinan, 4),
                    "balasan": chat_res["jawaban"],
                    "ditolak": bool(chat_res.get("ditolak", False)),
                }
            except Exception:
                pass
        return {
            "intent": intent,
            "keyakinan": round(keyakinan, 4),
            "balasan": build_whatsapp_fallback(bersih),
            "ditolak": False,
        }

    if intent == "laporan":
        tautan_laporan = f" di {base_url}/penghuni/lapor-kerusakan" if base_url else ""
        return {
            "intent": intent,
            "keyakinan": round(keyakinan, 4),
            "balasan": (
                f"Untuk melaporkan kerusakan fasilitas, silakan isi formulir laporan pada website Kos Putri Alhamra{tautan_laporan} "
                "agar foto kondisi awal dan progres perbaikan terdokumentasi dengan rapi."
            ),
            "ditolak": False,
        }

    if intent == "tagihan":
        tautan_tagihan = f" ({base_url}/penghuni/tagihan)" if base_url else ""
        return {
            "intent": intent,
            "keyakinan": round(keyakinan, 4),
            "balasan": (
                f"Silakan login ke website Kos Putri Alhamra{tautan_tagihan} untuk memeriksa status tagihan bulanan "
                "dan mengunggah bukti pembayaran Anda."
            ),
            "ditolak": False,
        }

    if intent == "hubungi_pemilik":
        return {
            "intent": intent,
            "keyakinan": round(keyakinan, 4),
            "balasan": (
                f"Anda dapat menghubungi pengelola kos (Pak Yusuf) melalui WhatsApp di nomor {WHATSAPP_DISPLAY_NUMBER}: "
                f"{wa_link}"
            ),
            "ditolak": False,
        }

    return {
        "intent": intent,
        "keyakinan": round(keyakinan, 4),
        "balasan": build_whatsapp_fallback(bersih),
        "ditolak": True,
    }


def format_telegram_html(text: str) -> str:
    """Konversi teks terstruktur menjadi HTML Telegram yang aman dari karakter spesial."""
    if not text:
        return ""
    escaped = html.escape(text)
    formatted = re.sub(r"(?m)^(\d+\.\s+[^\n]+)$", r"<b>\1</b>", escaped)
    formatted = re.sub(
        r"(?m)^([ \t]*•\s+)((?!https?://)[^:\n]{2,45}:)",
        r"\1<b>\2</b>",
        formatted,
    )
    return formatted


def format_whatsapp_text(text: str) -> str:
    """Tambahkan penekanan bold WhatsApp pada judul bernomor untuk pesan multi-baris."""
    if not text or "\n" not in text:
        return text or ""
    return re.sub(r"(?m)^(\d+\.\s+[^\n]+)$", r"*\1*", text)

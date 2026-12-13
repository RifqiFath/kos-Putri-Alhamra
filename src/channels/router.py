"""Router percakapan bersama untuk kanal Telegram & WhatsApp Cloud API (SQk)."""

import html
import re

from src.rag.engine import WHATSAPP_BASE_URL, build_whatsapp_fallback

WHATSAPP_DISPLAY_NUMBER = "+62 813-7195-8826"
_MENU_CHOICE_RE = re.compile(r"^(?:no\.?|nomor|pilihan|menu)?\s*([1-4])$", flags=re.IGNORECASE)
_MENU_INTENT_MAP = {
    "2": "laporan",
    "3": "tagihan",
    "4": "hubungi_pemilik",
}
_LEADING_NON_WORD_RE = re.compile(r"^[^\w]+")
QUICK_BUTTON_MAP: dict[str, dict] = {
    "harga & diskon": {
        "mode": "rag",
        "query": "Berapa harga sewa kamar dan diskon bayar beberapa bulan sekaligus?",
    },
    "fasilitas & kamar": {
        "mode": "rag",
        "query": "Apa saja fasilitas kamar, fasilitas bersama, dan rincian tipe kamar?",
    },
    "lokasi & kampus": {
        "mode": "rag",
        "query": "Di mana alamat lengkap Kos Putri Alhamra dan dekat kampus apa saja?",
    },
    "jam malam & aturan": {
        "mode": "rag",
        "query": "Apa saja peraturan kos, jam malam, dan aturan tamu menginap?",
    },
    "lapor kerusakan": {"mode": "intent", "intent": "laporan"},
    "tagihan & bayar": {"mode": "intent", "intent": "tagihan"},
    "website & katalog": {"mode": "website"},
    "hubungi pak yusuf": {"mode": "intent", "intent": "hubungi_pemilik"},
}


def resolve_quick_button(teks: str) -> dict | None:
    """Cocokkan label tombol cepat 1-tap (baik dengan maupun tanpa emoji di awal)."""
    kunci = _LEADING_NON_WORD_RE.sub("", (teks or "").strip()).strip().lower()
    return QUICK_BUTTON_MAP.get(kunci)


def _extract_intent(res) -> tuple[str, float]:
    if isinstance(res, dict):
        return str(res.get("intent", "luar_konteks")), float(res.get("keyakinan", 0.0))
    return str(res.intent), float(res.keyakinan)


def _extract_laporan(res) -> tuple[str, str, float]:
    if isinstance(res, dict):
        return (
            str(res.get("kategori", "lainnya")).strip().lower(),
            str(res.get("urgensi", "rendah")).strip().lower(),
            float(res.get("keyakinan", 0.0)),
        )
    return (
        str(res.kategori).strip().lower(),
        str(res.urgensi).strip().lower(),
        float(res.keyakinan),
    )


def proses_pesan_kanal(
    teks: str,
    intent_fn,
    rag_engine=None,
    ambang_keyakinan: float = 0.7,
    web_app_url: str = "",
    laporan_fn=None,
) -> dict:
    """Klasifikasikan intent pesan dari kanal eksternal dan arahkan ke balasan yang sesuai."""
    bersih = (teks or "").strip()
    base_url = (web_app_url or "").strip().rstrip("/")
    wa_link = WHATSAPP_BASE_URL

    menu_match = _MENU_CHOICE_RE.match(bersih)
    quick_btn = None
    skip_laporan_ai = False
    if menu_match:
        pilihan = menu_match.group(1)
        if pilihan == "1":
            return {
                "intent": "info_kos",
                "keyakinan": 1.0,
                "balasan": (
                    "Silakan ketik langsung pertanyaan seputar Kos Putri Alhamra yang ingin Anda ketahui!\n"
                    "Contohnya:\n"
                    "- Harga kamar AC & Non-AC (sendiri/berdua)\n"
                    "- Diskon bayar beberapa bulan sekaligus\n"
                    "- Alamat lengkap & lokasi dekat kampus\n"
                    "- Fasilitas kamar, WiFi, parkir, jam malam, & aturan kos"
                ),
                "ditolak": False,
                "darurat": False,
            }
        intent = _MENU_INTENT_MAP[pilihan]
        keyakinan = 1.0
        skip_laporan_ai = True
    else:
        quick_btn = resolve_quick_button(bersih)
        if quick_btn is not None:
            mode = quick_btn.get("mode")
            if mode == "rag":
                if rag_engine is not None:
                    try:
                        chat_res = rag_engine.generate_response(quick_btn["query"])
                        return {
                            "intent": "info_kos",
                            "keyakinan": 1.0,
                            "balasan": chat_res["jawaban"],
                            "ditolak": bool(chat_res.get("ditolak", False)),
                            "darurat": False,
                        }
                    except Exception:
                        pass
                return {
                    "intent": "info_kos",
                    "keyakinan": 1.0,
                    "balasan": build_whatsapp_fallback(bersih),
                    "ditolak": False,
                    "darurat": False,
                }
            if mode == "website":
                if base_url:
                    balasan_web = (
                        "Kunjungi website resmi Kos Putri Alhamra untuk melihat profil lengkap, fasilitas, "
                        "galeri foto, dan katalog kamar terbaru:\n"
                        f"• Landing Page: {base_url}\n"
                        f"• Katalog Kamar: {base_url}/kamar"
                    )
                else:
                    balasan_web = (
                        "Kunjungi website resmi Kos Putri Alhamra untuk melihat informasi lengkap, fasilitas, "
                        f"dan katalog kamar terbaru, atau hubungi Pak Yusuf melalui WhatsApp ({WHATSAPP_DISPLAY_NUMBER}): {wa_link}"
                    )
                return {
                    "intent": "info_kos",
                    "keyakinan": 1.0,
                    "balasan": balasan_web,
                    "ditolak": False,
                    "darurat": False,
                    "aksi_tombol": "website",
                }
            intent = quick_btn["intent"]
            keyakinan = 1.0
            skip_laporan_ai = True
        else:
            try:
                intent_res = intent_fn(bersih)
                intent, keyakinan = _extract_intent(intent_res)
            except Exception:
                intent = "luar_konteks"
                keyakinan = 0.0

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
                        "darurat": False,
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
            "darurat": False,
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
                    "darurat": False,
                }
            except Exception:
                pass
        return {
            "intent": intent,
            "keyakinan": round(keyakinan, 4),
            "balasan": build_whatsapp_fallback(bersih),
            "ditolak": False,
            "darurat": False,
        }

    if intent == "laporan":
        darurat = False
        ringkasan_laporan = None
        catatan_ai = ""
        if laporan_fn is not None and not skip_laporan_ai:
            try:
                lap_res = laporan_fn(bersih)
                kategori, urgensi, lap_conf = _extract_laporan(lap_res)
                darurat = urgensi == "tinggi"
                ringkasan_laporan = {
                    "kategori": kategori,
                    "urgensi": urgensi,
                    "keyakinan": round(lap_conf, 4),
                }
                catatan_ai = (
                    f" Terdeteksi sebagai laporan kategori {kategori.capitalize()} "
                    f"dengan tingkat urgensi {urgensi.upper()}."
                )
                if darurat:
                    catatan_ai += (
                        " Karena terdeteksi darurat, notifikasi prioritas juga diteruskan "
                        "ke pengelola kos (Pak Yusuf)."
                    )
            except Exception:
                pass

        tautan_laporan = f" di {base_url}/penghuni/lapor-kerusakan" if base_url else ""
        res_laporan = {
            "intent": intent,
            "keyakinan": round(keyakinan, 4),
            "balasan": (
                f"Untuk melaporkan kerusakan fasilitas, silakan isi formulir laporan pada website Kos Putri Alhamra{tautan_laporan} "
                f"agar foto kondisi awal dan progres perbaikan terdokumentasi dengan rapi.{catatan_ai}"
            ),
            "ditolak": False,
            "darurat": darurat,
        }
        if ringkasan_laporan is not None:
            res_laporan["ringkasan_laporan"] = ringkasan_laporan
        return res_laporan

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
            "darurat": False,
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
            "darurat": False,
        }

    return {
        "intent": intent,
        "keyakinan": round(keyakinan, 4),
        "balasan": build_whatsapp_fallback(bersih),
        "ditolak": True,
        "darurat": False,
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

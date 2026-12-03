import difflib
import os
import re
import time
from urllib.parse import quote

from dotenv import load_dotenv

try:
    import google.generativeai as genai
except ImportError:
    genai = None

try:
    from src.rag.vectorstore import VectorStore
except ImportError:
    VectorStore = None

load_dotenv()

DEFAULT_GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
RAG_MAX_DISTANCE = float(os.getenv("RAG_MAX_DISTANCE", "0.65"))
GEMINI_TIMEOUT = float(os.getenv("GEMINI_TIMEOUT", "15"))
WHATSAPP_NUMBER = "6281371958826"
WHATSAPP_BASE_URL = f"https://wa.me/{WHATSAPP_NUMBER}"

# Kamus normalisasi singkatan / bahasa santai chat Indonesia untuk pencarian RAG
RAG_SLANG_MAP = {
    "brp": "berapa",
    "lok": "lokasi alamat",
    "loks": "lokasi alamat",
    "almt": "alamat",
    "almat": "alamat",
    "alamt": "alamat",
    "dimana": "di mana",
    "dmn": "di mana",
    "dmna": "di mana",
    "kmr": "kamar",
    "kamr": "kamar",
    "kosan": "kos",
    "kost": "kos",
    "kostan": "kos",
    "hrg": "harga",
    "hrga": "harga",
    "bln": "bulan",
    "blnan": "bulanan",
    "sebulannya": "sebulan",
    "blh": "boleh",
    "bolh": "boleh",
    "bw": "bawa",
    "bwa": "bawa",
    "nginep": "menginap",
    "nginap": "menginap",
    "tmn": "teman",
    "temen": "teman",
    "mlm": "malam",
    "malem": "malam",
    "gk": "tidak",
    "ga": "tidak",
    "gak": "tidak",
    "tdk": "tidak",
    "nggak": "tidak",
    "ngga": "tidak",
    "yg": "yang",
    "dpt": "dapat",
    "dlm": "dalam",
    "fas": "fasilitas",
    "fasil": "fasilitas",
    "no": "nomor",
    "nmr": "nomor",
    "nomer": "nomor",
    "wa": "whatsapp",
    "byr": "bayar",
    "bayr": "bayar",
    "prkir": "parkir",
    "parkr": "parkir",
    "mtr": "motor",
    "mbl": "mobil",
    "smpah": "sampah",
    "bs": "bisa",
    "bsa": "bisa",
    "ad": "ada",
    "km": "kamar mandi",
    "gmn": "bagaimana",
    "gmna": "bagaimana",
    "gimana": "bagaimana",
    "aja": "saja",
    "aj": "saja",
    "dkt": "dekat",
    "tggl": "tanggal",
    "tgl": "tanggal",
    "tf": "transfer",
    "sndri": "sendiri",
    "brdua": "berdua",
    "listrk": "listrik",
    "lstrk": "listrik",
    "pgr": "pagar",
    "pndh": "pindah",
    "klr": "keluar",
    "syrt": "syarat",
    "dkm": "dokumen",
    "kntrk": "kontrak",
    "kmpus": "kampus",
    "kcg": "kucing",
    "rkok": "merokok",
    "rokok": "merokok",
    "req": "request",
    "disc": "diskon",
    "diskn": "diskon",
    "jt": "juta",
    "rb": "ribu",
    "bersih2": "bersih bersih",
    "sanksinya": "sanksi",
    "hukuman": "sanksi",
}

# Kata sensitif/luar-konteks yang tidak boleh dikoreksi ke kata domain kos (mis. putra -> putri)
PROTECTED_WORDS = {
    "putra",
    "pria",
    "cowok",
    "laki",
    "hotel",
    "puisi",
    "koki",
    "resep",
    "python",
    "presiden",
    "menteri",
    "bandara",
    "cuaca",
    "emas",
}

DOMAIN_VOCAB = [
    "alamat",
    "lokasi",
    "letak",
    "patokan",
    "dekat",
    "kampus",
    "unri",
    "stifar",
    "uin",
    "panam",
    "pekanbaru",
    "buraq",
    "harga",
    "sewa",
    "biaya",
    "tarif",
    "kamar",
    "mandi",
    "dalam",
    "sendiri",
    "berdua",
    "fasilitas",
    "wifi",
    "gratis",
    "cctv",
    "penjaga",
    "dapur",
    "ruang",
    "tamu",
    "parkir",
    "motor",
    "mobil",
    "listrik",
    "token",
    "prabayar",
    "bersih",
    "kasur",
    "bantal",
    "lemari",
    "granit",
    "kulkas",
    "kompor",
    "setrika",
    "elektronik",
    "malam",
    "tutup",
    "pagar",
    "pintu",
    "kunci",
    "gembok",
    "teman",
    "keluarga",
    "berkunjung",
    "menginap",
    "minggu",
    "bulan",
    "bulanan",
    "harian",
    "mingguan",
    "hewan",
    "pelihara",
    "peliharaan",
    "kucing",
    "merokok",
    "dilarang",
    "sampah",
    "kebersihan",
    "kebisingan",
    "sanksi",
    "peraturan",
    "aturan",
    "bayar",
    "pembayaran",
    "jatuh",
    "tempo",
    "tanggal",
    "transfer",
    "pindah",
    "keluar",
    "dokumen",
    "syarat",
    "perjanjian",
    "kontrak",
    "pesan",
    "survei",
    "pengelola",
    "pemilik",
    "yusuf",
    "nomor",
    "whatsapp",
    "putri",
    "keamanan",
    "laundry",
    "katering",
    "berapa",
    "boleh",
    "tidak",
    "bawa",
    "diurus",
    "pihak",
    "siapa",
    "request",
    "diskon",
    "potongan",
    "teguran",
    "ditegur",
    "petugas",
    "tagihan",
    "sekaligus",
    "tambah",
    "pasang",
]
_DOMAIN_VOCAB_SET = set(DOMAIN_VOCAB)

_FOLLOWUP_CUES = {
    "itu",
    "tersebut",
    "kalau",
    "kalo",
    "terus",
    "trus",
    "lalu",
    "juga",
    "sama",
    "termasuk",
    "yang",
    "lainnya",
    "lagi",
}
_TOPIC_SWITCH_WORDS = {
    "alamat",
    "lokasi",
    "parkir",
    "kucing",
    "merokok",
    "sampah",
    "cctv",
    "kampus",
    "sanksi",
    "pindah",
    "dokumen",
}


def normalize_rag_query(text: str) -> str:
    """Normalisasi singkatan, slang chat, dan typo ringan khusus query pencarian RAG."""
    if not text:
        return ""
    cleaned = re.sub(r"[^\w\s]", " ", text.lower())
    tokens = cleaned.split()
    normalized_tokens: list[str] = []

    for tok in tokens:
        if tok in RAG_SLANG_MAP:
            normalized_tokens.extend(RAG_SLANG_MAP[tok].split())
            continue
        if (
            len(tok) >= 4
            and tok not in PROTECTED_WORDS
            and tok not in _DOMAIN_VOCAB_SET
        ):
            matches = difflib.get_close_matches(tok, DOMAIN_VOCAB, n=1, cutoff=0.82)
            if matches:
                normalized_tokens.append(matches[0])
                continue
        normalized_tokens.append(tok)

    return " ".join(normalized_tokens) if normalized_tokens else text.strip()


def _build_retrieval_query(user_query: str, riwayat: list | None) -> str:
    """Bangun query pencarian RAG ternormalisasi, plus pengayaan konteks multi-turn bila relevan."""
    norm_q = normalize_rag_query(user_query)
    if not riwayat:
        return norm_q

    tokens = norm_q.split()
    if (
        len(tokens) <= 7
        and any(t in _FOLLOWUP_CUES for t in tokens)
        and not any(t in _TOPIC_SWITCH_WORDS for t in tokens)
    ):
        last_user_msg = ""
        for item in reversed(riwayat):
            if not isinstance(item, dict):
                continue
            peran = str(
                item.get("peran")
                or item.get("role")
                or item.get("dari")
                or item.get("pengirim")
                or "pengguna"
            ).strip().lower()
            teks = str(
                item.get("teks")
                or item.get("content")
                or item.get("pesan")
                or ""
            ).strip()
            if teks and peran not in {"asisten", "assistant", "bot"}:
                last_user_msg = teks
                break
        if last_user_msg:
            last_norm = normalize_rag_query(last_user_msg)
            if last_norm and last_norm != norm_q:
                return f"{norm_q} {last_norm}"

    return norm_q


def build_whatsapp_fallback(user_query: str) -> str:
    """Bangun pesan fallback sopan disertai tautan WhatsApp Pak Yusuf yang ter-encode."""
    pesan_wa = f"Halo Pak Yusuf, saya ingin bertanya: {user_query}".strip()
    tautan_wa = f"{WHATSAPP_BASE_URL}?text={quote(pesan_wa)}"
    return (
        "Maaf, saya tidak menemukan informasi yang sesuai di pengetahuan Kos Putri Alhamra. "
        f"Silakan hubungi pengelola kos (Pak Yusuf) langsung melalui WhatsApp: {tautan_wa}"
    )


def _format_riwayat(riwayat: list | None) -> str:
    """Format maksimal 4 pesan terakhir dari riwayat percakapan untuk prompt."""
    if not riwayat:
        return "(Belum ada riwayat percakapan sebelumnya)"

    baris = []
    for item in riwayat[-4:]:
        if not isinstance(item, dict):
            continue
        peran = str(
            item.get("peran")
            or item.get("role")
            or item.get("dari")
            or item.get("pengirim")
            or "pengguna"
        ).strip()
        teks = str(
            item.get("teks")
            or item.get("content")
            or item.get("pesan")
            or ""
        ).strip()
        if teks:
            baris.append(f"- {peran}: {teks}")
    return "\n".join(baris) if baris else "(Belum ada riwayat percakapan sebelumnya)"


class RAGEngine:
    def __init__(self, vectorstore=None, model=None):
        if vectorstore is not None:
            self.vs = vectorstore
        else:
            if VectorStore is None:
                raise RuntimeError("Modul VectorStore/chromadb belum terpasang.")
            self.vs = VectorStore()

        if model is not None:
            self.model = model
        else:
            if genai is None:
                raise RuntimeError("Modul google-generativeai belum terpasang.")
            genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))
            self.model = genai.GenerativeModel(DEFAULT_GEMINI_MODEL)

    def generate_response(self, user_query: str, riwayat: list | None = None):
        # 1. Retrieval (top-k = 5) dengan query ternormalisasi + konteks riwayat bila relevan
        retrieval_query = _build_retrieval_query(user_query, riwayat)
        context_data = self.vs.query(retrieval_query, n_results=5)
        distances = context_data.get("distances", [[]])[0]
        docs = context_data.get("documents", [[]])[0]
        metas = context_data.get("metadatas", [[]])[0]

        # Ambang kemiripan: jika jarak cosine terbaik > threshold, tolak di luar konteks
        if not docs or (distances and min(distances) > RAG_MAX_DISTANCE):
            return {
                "jawaban": build_whatsapp_fallback(user_query),
                "sumber": [],
                "ditolak": True,
            }

        context_text = "\n---\n".join(docs)
        riwayat_text = _format_riwayat(riwayat)

        # 2. Prompt Engineering dengan 3 contoh few-shot (SQg) + riwayat percakapan
        prompt = f"""Kamu adalah asisten virtual "Alhamra AI" yang sopan dan membantu untuk Kos Putri Alhamra.
Tugasmu adalah menjawab pertanyaan calon penghuni atau penghuni kos hanya berdasarkan KONTEKS yang diberikan, dengan tetap memperhatikan RIWAYAT PERCAKAPAN bila ada pertanyaan lanjutan.

CONTOH GAYA JAWABAN:
Pertanyaan: Apakah boleh bawa kucing?
Jawaban: Maaf, di Kos Putri Alhamra tidak diperbolehkan membawa hewan peliharaan.

Pertanyaan: Jam malam kos jam berapa?
Jawaban: Pintu dikunci pada jam 22.00 WIB untuk hari biasa dan jam 22.30 WIB untuk malam minggu.

Pertanyaan: Siapa presiden Indonesia saat ini?
Jawaban: Maaf, saya tidak tahu informasi tersebut karena hanya melayani pertanyaan seputar Kos Putri Alhamra. Silakan hubungi pemilik kos (Pak Yusuf) bila ada kebutuhan lain.

RIWAYAT PERCAKAPAN:
{riwayat_text}

KONTEKS:
{context_text}

PERTANYAAN PENGGUNA:
{user_query}

ATURAN JAWABAN:
1. Jika jawaban ada di KONTEKS, jawab dengan ringkas, ramah, dan akurat.
2. Jika jawaban TIDAK ADA di KONTEKS, jawab bahwa kamu tidak tahu dan sarankan menghubungi pemilik kos (Pak Yusuf).
3. Gunakan Bahasa Indonesia yang sopan.
4. Jangan memberikan informasi di luar KONTEKS yang disediakan.

JAWABAN:"""

        # 3. Generation dengan retry maksimal 2 kali (WP10.2)
        last_err = None
        for attempt in range(3):
            try:
                response = self.model.generate_content(
                    prompt,
                    request_options={"timeout": GEMINI_TIMEOUT},
                )
                text = response.text.strip()
                lower_text = text.lower()
                ditolak = any(
                    marker in lower_text
                    for marker in (
                        "tidak tahu",
                        "di luar konteks",
                        "tidak tersedia di konteks",
                        "tidak ada di konteks",
                        "hanya melayani pertanyaan seputar",
                        "hanya dapat menjawab pertanyaan seputar",
                    )
                )
                if ditolak:
                    if WHATSAPP_BASE_URL not in text:
                        text = build_whatsapp_fallback(user_query)
                    return {
                        "jawaban": text,
                        "sumber": [],
                        "ditolak": True,
                    }

                sumber = [m["id"] for m in metas]
                return {
                    "jawaban": text,
                    "sumber": sumber,
                    "ditolak": False,
                }
            except Exception as exc:
                last_err = exc
                if attempt < 2:
                    time.sleep(1.0)
        raise last_err


if __name__ == "__main__":
    engine = RAGEngine()
    print(engine.generate_response("Apakah boleh bawa kucing?"))

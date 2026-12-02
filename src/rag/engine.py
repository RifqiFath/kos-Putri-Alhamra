import os
import time
import google.generativeai as genai
from dotenv import load_dotenv
from src.rag.vectorstore import VectorStore

load_dotenv()

DEFAULT_GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
RAG_MAX_DISTANCE = float(os.getenv("RAG_MAX_DISTANCE", "0.75"))


class RAGEngine:
    def __init__(self):
        self.vs = VectorStore()
        genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))
        self.model = genai.GenerativeModel(DEFAULT_GEMINI_MODEL)

    def generate_response(self, user_query: str):
        # 1. Retrieval (top-k = 3)
        context_data = self.vs.query(user_query, n_results=3)
        distances = context_data.get("distances", [[]])[0]
        docs = context_data.get("documents", [[]])[0]
        metas = context_data.get("metadatas", [[]])[0]

        # Ambang kemiripan: jika jarak cosine terbaik > threshold, tolak di luar konteks
        if not docs or (distances and min(distances) > RAG_MAX_DISTANCE):
            return {
                "jawaban": (
                    "Maaf, saya hanya dapat menjawab pertanyaan seputar Kos Putri Alhamra. "
                    "Untuk pertanyaan lain, silakan hubungi pengelola kos (Pak Yusuf)."
                ),
                "sumber": [],
                "ditolak": True,
            }

        context_text = "\n---\n".join(docs)

        # 2. Prompt Engineering dengan 3 contoh few-shot (SQg)
        prompt = f"""Kamu adalah asisten virtual "Alhamra AI" yang sopan dan membantu untuk Kos Putri Alhamra.
Tugasmu adalah menjawab pertanyaan calon penghuni atau penghuni kos hanya berdasarkan KONTEKS yang diberikan.

CONTOH GAYA JAWABAN:
Pertanyaan: Apakah boleh bawa kucing?
Jawaban: Maaf, di Kos Putri Alhamra tidak diperbolehkan membawa hewan peliharaan.

Pertanyaan: Jam malam kos jam berapa?
Jawaban: Pintu dikunci pada jam 22.00 WIB untuk hari biasa dan jam 22.30 WIB untuk malam minggu.

Pertanyaan: Siapa presiden Indonesia saat ini?
Jawaban: Maaf, saya tidak tahu informasi tersebut karena hanya melayani pertanyaan seputar Kos Putri Alhamra. Silakan hubungi pemilik kos (Pak Yusuf) bila ada kebutuhan lain.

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
                response = self.model.generate_content(prompt)
                text = response.text.strip()
                sumber = [m["id"] for m in metas]
                return {
                    "jawaban": text,
                    "sumber": sumber,
                    "ditolak": "tidak tahu" in text.lower() or "di luar konteks" in text.lower(),
                }
            except Exception as exc:
                last_err = exc
                if attempt < 2:
                    time.sleep(1.0)
        raise last_err


if __name__ == "__main__":
    engine = RAGEngine()
    print(engine.generate_response("Apakah boleh bawa kucing?"))

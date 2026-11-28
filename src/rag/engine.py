import os
import google.generativeai as genai
from dotenv import load_dotenv
from src.rag.vectorstore import VectorStore

load_dotenv()

class RAGEngine:
    def __init__(self):
        self.vs = VectorStore()
        genai.configure(api_key=os.getenv("GOOGLE_API_KEY"))
        self.model = genai.GenerativeModel('gemini-1.5-flash')
        
    def generate_response(self, user_query: str):
        # 1. Retrieval
        context_data = self.vs.query(user_query, n_results=2)
        context_text = "\n---\n".join(context_data['documents'][0])
        
        # 2. Prompt Engineering (SQg)
        prompt = f"""
Kamu adalah asisten virtual "Alhamra AI" yang sopan dan membantu untuk Kos Putri Alhamra.
Tugasmu adalah menjawab pertanyaan calon penghuni atau penghuni kos hanya berdasarkan konteks yang diberikan.

KONTEKS:
{context_text}

PERTANYAAN PENGGUNA:
{user_query}

ATURAN JAWABAN:
1. Jika jawaban ada di konteks, jawab dengan ringkas dan ramah.
2. Jika jawaban TIDAK ADA di konteks, jawab bahwa kamu tidak tahu dan sarankan untuk menghubungi pemilik kos (Pak Yusuf).
3. Gunakan Bahasa Indonesia yang sopan.
4. Jangan memberikan informasi di luar konteks yang disediakan.

JAWABAN:"""

        # 3. Generation
        response = self.model.generate_content(prompt)
        
        # 4. Metadata sumber (SQe)
        sumber = [m['id'] for m in context_data['metadatas'][0]]
        
        return {
            "jawaban": response.text.strip(),
            "sumber": sumber,
            "ditolak": "tidak tahu" in response.text.lower() or "hubungi pemilik" in response.text.lower()
        }

if __name__ == "__main__":
    # Smoke test
    engine = RAGEngine()
    print(engine.generate_response("Apakah boleh bawa kucing?"))

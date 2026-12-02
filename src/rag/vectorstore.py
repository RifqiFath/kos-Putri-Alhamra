import json
import os
import chromadb
from chromadb.utils import embedding_functions

# Ponytail: model multilingual-22paraphrase dipilih karena ringan dan support Bahasa Indonesia
EMBED_MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"

class VectorStore:
    def __init__(self, db_path: str | None = None):
        resolved_path = db_path or os.getenv("CHROMA_DB_PATH", "data/chroma_db")
        self.client = chromadb.PersistentClient(path=resolved_path)
        # Gunakan SentenceTransformer default dari ChromaDB (atau via API)
        self.embed_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name=EMBED_MODEL_NAME
        )
        self.collection = self.client.get_or_create_collection(
            name="faq_kos",
            embedding_function=self.embed_fn,
            metadata={"hnsw:space": "cosine"}
        )

    def add_documents_from_json(self, json_path: str):
        """Indeks ulang data FAQ ke ChromaDB."""
        if not os.path.exists(json_path):
            return
            
        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            
        ids = []
        documents = []
        metadatas = []
        
        for item in data:
            ids.append(item["id"])
            # Gabung pertanyaan dan jawaban sebagai dokumen yang di-search
            documents.append(f"Pertanyaan: {item['pertanyaan']}\nJawaban: {item['jawaban']}")
            metadatas.append({"topik": item["topik"], "id": item["id"]})
            
        self.collection.upsert(
            ids=ids,
            documents=documents,
            metadatas=metadatas
        )

    def query(self, text: str, n_results: int = 3):
        """Ambil konteks paling relevan."""
        results = self.collection.query(
            query_texts=[text],
            n_results=n_results
        )
        return results

if __name__ == "__main__":
    # Test & Inisialisasi
    vs = VectorStore()
    vs.add_documents_from_json("data/faq.json")
    res = vs.query("Berapa harga kamar?")
    print(f"Hasil query: {res['documents'][0][0]}")

import hashlib
import json
import os
import chromadb
from chromadb.utils import embedding_functions
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Model multilingual dipilih karena ringan dan mendukung Bahasa Indonesia
EMBED_MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"


def compute_file_sha256(file_path: str) -> str:
    """Hitung hash SHA-256 isi file untuk mendeteksi perubahan konten FAQ."""
    digest = hashlib.sha256()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


class VectorStore:
    def __init__(
        self,
        db_path: str | None = None,
        dense_weight: float = 0.90,
        lexical_weight: float = 0.10,
    ):
        resolved_path = db_path or os.getenv("CHROMA_DB_PATH", "data/chroma_db")
        self.db_path = resolved_path
        self.dense_weight = dense_weight
        self.lexical_weight = lexical_weight
        self.client = chromadb.PersistentClient(path=resolved_path)
        self.embed_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name=EMBED_MODEL_NAME
        )
        self.collection = self.client.get_or_create_collection(
            name="faq_kos",
            embedding_function=self.embed_fn,
            metadata={"hnsw:space": "cosine"},
        )
        self._lexical_ids: list[str] = []
        self._lexical_docs: list[str] = []
        self._lexical_metas: list[dict] = []
        self._word_vectorizer: TfidfVectorizer | None = None
        self._word_matrix = None
        self._char_vectorizer: TfidfVectorizer | None = None
        self._char_matrix = None
        self._refresh_lexical_index()

    def _refresh_lexical_index(self):
        """Bangun ulang indeks TF-IDF kata & karakter n-gram dari koleksi ChromaDB."""
        data = self.collection.get(include=["documents", "metadatas"])
        self._lexical_ids = data.get("ids") or []
        self._lexical_docs = data.get("documents") or []
        self._lexical_metas = data.get("metadatas") or []

        if not self._lexical_docs:
            self._word_vectorizer = None
            self._word_matrix = None
            self._char_vectorizer = None
            self._char_matrix = None
            return

        self._word_vectorizer = TfidfVectorizer(
            lowercase=True,
            ngram_range=(1, 2),
            sublinear_tf=True,
            token_pattern=r"\b\w+\b",
        )
        self._word_matrix = self._word_vectorizer.fit_transform(self._lexical_docs)

        self._char_vectorizer = TfidfVectorizer(
            lowercase=True,
            analyzer="char_wb",
            ngram_range=(3, 5),
            sublinear_tf=True,
        )
        self._char_matrix = self._char_vectorizer.fit_transform(self._lexical_docs)

    def needs_reindex(self, json_path: str) -> bool:
        """True jika jumlah dokumen berbeda atau hash SHA-256 file faq.json berubah."""
        if not os.path.exists(json_path):
            return False

        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        expected_count = len(data)
        if self.collection.count() != expected_count:
            return True

        hash_file = os.path.join(self.db_path, ".faq_hash")
        if not os.path.exists(hash_file):
            return True
        try:
            with open(hash_file, "r", encoding="utf-8") as hf:
                stored_hash = hf.read().strip()
        except OSError:
            return True

        return stored_hash != compute_file_sha256(json_path)

    def add_documents_from_json(self, json_path: str):
        """Indeks ulang data FAQ (hapus orphan ID, upsert, simpan hash SHA-256, & refresh TF-IDF)."""
        if not os.path.exists(json_path):
            return

        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        ids = []
        documents = []
        metadatas = []

        for item in data:
            ids.append(item["id"])
            doc_text = f"Pertanyaan: {item['pertanyaan']}\nJawaban: {item['jawaban']}"
            kata_kunci = (item.get("kata_kunci") or "").strip()
            if kata_kunci:
                doc_text += f"\nKata kunci: {kata_kunci}"
            documents.append(doc_text)
            metadatas.append({"topik": item["topik"], "id": item["id"]})

        existing_ids = set((self.collection.get(include=[]) or {}).get("ids") or [])
        stale_ids = existing_ids - set(ids)
        if stale_ids:
            self.collection.delete(ids=list(stale_ids))

        if ids:
            self.collection.upsert(
                ids=ids,
                documents=documents,
                metadatas=metadatas,
            )

        try:
            os.makedirs(self.db_path, exist_ok=True)
            hash_file = os.path.join(self.db_path, ".faq_hash")
            with open(hash_file, "w", encoding="utf-8") as hf:
                hf.write(compute_file_sha256(json_path))
        except OSError:
            pass

        self._refresh_lexical_index()

    def query(self, text: str, n_results: int = 3):
        """Ambil konteks paling relevan dengan Hybrid Retrieval (embedding + leksikal)."""
        count = self.collection.count()
        if count == 0:
            return {"ids": [[]], "documents": [[]], "metadatas": [[]], "distances": [[]]}

        if len(self._lexical_ids) != count:
            self._refresh_lexical_index()

        candidate_k = min(count, max(n_results * 5, 30))
        dense_res = self.collection.query(
            query_texts=[text],
            n_results=candidate_k,
            include=["documents", "metadatas", "distances"],
        )

        cand_ids = dense_res.get("ids", [[]])[0]
        cand_docs = dense_res.get("documents", [[]])[0]
        cand_metas = dense_res.get("metadatas", [[]])[0]
        cand_dists = dense_res.get("distances", [[]])[0]

        if not cand_ids or self._word_vectorizer is None or self._char_vectorizer is None:
            top_k = min(n_results, len(cand_ids))
            return {
                "ids": [cand_ids[:top_k]],
                "documents": [cand_docs[:top_k]],
                "metadatas": [cand_metas[:top_k]],
                "distances": [cand_dists[:top_k]],
            }

        word_sim = cosine_similarity(
            self._word_vectorizer.transform([text]),
            self._word_matrix,
        )[0]
        char_sim = cosine_similarity(
            self._char_vectorizer.transform([text]),
            self._char_matrix,
        )[0]
        id_to_idx = {doc_id: idx for idx, doc_id in enumerate(self._lexical_ids)}

        scored = []
        for doc_id, doc, meta, d_dense in zip(cand_ids, cand_docs, cand_metas, cand_dists):
            idx = id_to_idx.get(doc_id)
            if idx is not None:
                s_lex = 0.6 * float(word_sim[idx]) + 0.4 * float(char_sim[idx])
                s_lex = min(max(s_lex, 0.0), 1.0)
                d_lex = 1.0 - s_lex
                d_hybrid = self.dense_weight * float(d_dense) + self.lexical_weight * d_lex
            else:
                d_hybrid = float(d_dense)
            scored.append((d_hybrid, doc_id, doc, meta))

        scored.sort(key=lambda item: item[0])
        top = scored[: min(n_results, len(scored))]

        return {
            "ids": [[item[1] for item in top]],
            "documents": [[item[2] for item in top]],
            "metadatas": [[item[3] for item in top]],
            "distances": [[round(float(item[0]), 6) for item in top]],
        }


if __name__ == "__main__":
    vs = VectorStore()
    vs.add_documents_from_json("data/faq.json")
    res = vs.query("Berapa harga kamar?")
    print(f"Hasil query: {res['documents'][0][0]}")

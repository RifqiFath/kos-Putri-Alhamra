import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion
from Sastrawi.Stemmer.StemmerFactory import StemmerFactory

# Normalisasi kata sehari-hari (slang → formal)
NORM_MAP = {
    "gk": "tidak",
    "gak": "tidak",
    "sdh": "sudah",
    "udah": "sudah",
    "blm": "belum",
    "utk": "untuk",
    "krn": "karena",
    "klo": "jika",
    "gmbar": "gambar",
    "dgn": "dengan",
    "tp": "tapi",
    "wkwk": "tertarun-tertaun",
    "dah": "sudah",
}

# Kata stopword Indonesia dasar (akan dihilangkan saat preprocessing)
STOPWORDS_ID = {
    "adalah", "akan", "anda", "anjay", "atua", "bahwa", "dengan", "di", "dua",
    "hanya", "ini", "jadi", "juga", "kami", "kata", "kita", "mereka", "namun",
    "saat", "saja", "sampai", "selama", "semua", "tahu", "tentang", "telah",
    "pada", "saja", "sama", "sawaki", "secara", "sedang", "sehingga",
    "sejak", "siapa", "sementara", "sengaja", "tadi", "telah", "tentang",
    "tentu", "tersebut", "aja", "jg", "skali", "nya", "klo", "dah",
}


class Preprocessor:
    def __init__(self, use_stemmer=False, remove_stopwords=False):
        self.stemmer = StemmerFactory().create_stemmer() if use_stemmer else None
        self.remove_stopwords = remove_stopwords

    def clean(self, text):
        """Clean and normalize text for model input.

        Lowercases, strips URLs, removes emoji/symbols (keeps Indonesian
        unicode letters), normalizes slang via NORM_MAP, optionally removes
        stopwords and applies Sastrawi stemming.
        """
        if not text:
            return ""
        text = text.lower()
        # Remove URLs
        text = re.sub(r"http\S+|www\S+|https\S+", "", text, flags=re.MULTILINE)
        # Replace non-word chars (except Indonesian unicode) with space
        text = re.sub(r"[^\w\s\u00C0-\u024F]", " ", text)
        # Collapse multiple spaces
        text = re.sub(r"\s+", " ", text).strip()
        # Tokenize
        words = text.split()
        # Normalisasi slang
        normalized = [NORM_MAP.get(w, w) for w in words]
        # Remove stopwords if enabled
        if self.remove_stopwords:
            normalized = [w for w in normalized if w not in STOPWORDS_ID]
        # Stemming if enabled
        if self.stemmer:
            normalized = [self.stemmer.stem(w) for w in normalized]
        return " ".join(normalized)


def get_tfidf_vectorizer(max_features=5000, ngram_range=(1, 2)):
    """Return a TfidfVectorizer configured for Indonesian text.

    The vectorizer uses a simple word-split tokenizer since cleaning is
    already handled by Preprocessor.clean(). Fit on your training data
    before transforming.
    """
    return TfidfVectorizer(
        lowercase=False,  # already lowercased by Preprocessor
        max_features=max_features,
        ngram_range=ngram_range,
        token_pattern=r"\b\w+\b",
    )


def get_hybrid_tfidf_vectorizer(
    word_max_features=6000,
    char_max_features=10000,
    ngram_range=(1, 2),
    sublinear_tf=True,
    transformer_weights=None,
):
    """Return a FeatureUnion combining word TF-IDF and character n-gram TF-IDF."""
    return FeatureUnion(
        transformer_list=[
            (
                "word",
                TfidfVectorizer(
                    lowercase=False,
                    max_features=word_max_features,
                    ngram_range=ngram_range,
                    sublinear_tf=sublinear_tf,
                    token_pattern=r"\b\w+\b",
                ),
            ),
            (
                "char",
                TfidfVectorizer(
                    lowercase=False,
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    max_features=char_max_features,
                    sublinear_tf=sublinear_tf,
                ),
            ),
        ],
        transformer_weights=transformer_weights,
    )


# Small test harness
if __name__ == "__main__":
    p = Preprocessor(use_stemmer=True, remove_stopwords=True)
    sample = "Gk ada air di kamar, sdh lapor blm?"
    cleaned = p.clean(sample)
    print(f"Input:  {sample}")
    print(f"Cleaned: {cleaned}")

    # Demo TF-IDF vectorizer
    vec = get_tfidf_vectorizer(max_features=100)
    docs = ["ini contoh laporan air bocor", "listrik mati di lantai 2"]
    X = vec.fit_transform(docs)
    print(f"TF-IDF shape: {X.shape}")
    print(f"Feature names (first 5): {vec.get_feature_names_out()[:5]}")
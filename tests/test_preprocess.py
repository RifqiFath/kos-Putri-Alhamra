"""Unit tests for text preprocessing and TF-IDF vectorizer utilities."""

from src.preprocess import Preprocessor, STOPWORDS_ID, get_tfidf_vectorizer


def test_clean_lowercase_url_and_symbols():
    """clean() lowercases text, removes URLs, and strips symbols/emoji."""
    prep = Preprocessor(use_stemmer=False, remove_stopwords=False)
    raw = "Halo!! Cek https://contoh.com/info dan www.alhamra.id — Air BOCOR di kamar #3 😢"
    cleaned = prep.clean(raw)

    assert cleaned == "halo cek dan air bocor di kamar 3"
    assert "https" not in cleaned
    assert "www" not in cleaned
    assert "#" not in cleaned
    assert "!" not in cleaned


def test_clean_normalizes_slang():
    """clean() normalizes common Indonesian slang words via NORM_MAP."""
    prep = Preprocessor(use_stemmer=False, remove_stopwords=False)
    cleaned = prep.clean("Gk ada air, sdh lapor tp blm dicek")

    assert cleaned == "tidak ada air sudah lapor tapi belum dicek"


def test_clean_empty_and_none():
    """clean() returns empty string for empty string or None."""
    prep = Preprocessor(use_stemmer=False, remove_stopwords=False)

    assert prep.clean("") == ""
    assert prep.clean(None) == ""


def test_clean_remove_stopwords():
    """clean() removes Indonesian stopwords when remove_stopwords=True."""
    prep = Preprocessor(use_stemmer=False, remove_stopwords=True)
    cleaned = prep.clean("Ini adalah laporan di kamar ini")

    tokens = cleaned.split()
    assert "laporan" in tokens
    assert "kamar" in tokens
    for word in ("ini", "adalah", "di"):
        assert word in STOPWORDS_ID
        assert word not in tokens


def test_get_tfidf_vectorizer_config_and_fit():
    """get_tfidf_vectorizer() returns configured TfidfVectorizer and fits texts."""
    vec = get_tfidf_vectorizer(max_features=50, ngram_range=(1, 2))
    assert vec.lowercase is False
    assert vec.max_features == 50
    assert vec.ngram_range == (1, 2)

    docs = [
        "air kamar mandi bocor",
        "lampu kamar mati dan listrik padam",
    ]
    matrix = vec.fit_transform(docs)
    assert matrix.shape[0] == 2
    assert matrix.shape[1] > 0
    features = vec.get_feature_names_out()
    assert "air" in features
    assert "kamar" in features

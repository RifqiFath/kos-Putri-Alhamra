"""Unit tests for RAGEngine and data/faq.json integrity."""

import json
import os
from unittest.mock import MagicMock
from urllib.parse import quote

import src.rag.engine as rag_mod
from src.rag.engine import RAGEngine, WHATSAPP_BASE_URL


def test_rag_in_context_with_riwayat():
    """In-context query calls Gemini once, returns sumber, and includes up to 4 recent history turns."""
    mock_vs = MagicMock()
    mock_vs.query.return_value = {
        "distances": [[0.25, 0.42]],
        "documents": [[
            "Pertanyaan: Berapa harga sewa kamar?\nJawaban: Rp700.000/bulan sendiri, Rp900.000/bulan berdua.",
            "Pertanyaan: Apakah biaya sewa sudah termasuk listrik dan air?\nJawaban: Sudah termasuk air, listrik token.",
        ]],
        "metadatas": [[{"id": "faq_1"}, {"id": "faq_3"}]],
    }

    mock_model = MagicMock()
    mock_model.generate_content.return_value = MagicMock(
        text="Harga sewa kamar sendiri Rp700.000 per bulan sudah termasuk air bersih."
    )

    engine = RAGEngine(vectorstore=mock_vs, model=mock_model)
    riwayat = [
        {"peran": "pengguna", "teks": "pesan lama 1"},
        {"peran": "asisten", "teks": "pesan lama 2"},
        {"peran": "pengguna", "teks": "Tipe kamar ada apa saja?"},
        {"peran": "asisten", "teks": "Ada tipe sendiri dan berdua."},
        {"peran": "pengguna", "teks": "Yang sendiri berapa?"},
        {"peran": "asisten", "teks": "Rp700.000 per bulan."},
    ]

    res = engine.generate_response("Sudah termasuk air?", riwayat=riwayat)

    assert res["ditolak"] is False
    assert res["sumber"] == ["faq_1", "faq_3"]
    assert "700.000" in res["jawaban"]
    mock_model.generate_content.assert_called_once()
    assert mock_model.generate_content.call_args.kwargs.get("request_options") == {
        "timeout": rag_mod.GEMINI_TIMEOUT
    }

    sent_prompt = mock_model.generate_content.call_args[0][0]
    assert "RIWAYAT PERCAKAPAN:" in sent_prompt
    assert "pesan lama 1" not in sent_prompt
    assert "pesan lama 2" not in sent_prompt
    assert "Tipe kamar ada apa saja?" in sent_prompt
    assert "Rp700.000 per bulan." in sent_prompt


def test_rag_out_of_context_rejected_without_llm():
    """Query exceeding RAG_MAX_DISTANCE is rejected without calling Gemini and includes WA link."""
    mock_vs = MagicMock()
    mock_vs.query.return_value = {
        "distances": [[rag_mod.RAG_MAX_DISTANCE + 0.15]],
        "documents": [["Pertanyaan: Lainnya\nJawaban: Info kos"]],
        "metadatas": [[{"id": "faq_1"}]],
    }
    mock_model = MagicMock()

    engine = RAGEngine(vectorstore=mock_vs, model=mock_model)
    query = "Siapa presiden Indonesia?"
    res = engine.generate_response(query)

    mock_model.generate_content.assert_not_called()
    assert res["ditolak"] is True
    assert res["sumber"] == []
    assert WHATSAPP_BASE_URL in res["jawaban"]
    assert quote(f"Halo Pak Yusuf, saya ingin bertanya: {query}") in res["jawaban"]


def test_rag_llm_unknown_appends_whatsapp_link():
    """When Gemini answers with unknown marker, response is marked ditolak=True with WA link."""
    mock_vs = MagicMock()
    mock_vs.query.return_value = {
        "distances": [[0.45]],
        "documents": [["Pertanyaan: Harga\nJawaban: Rp700.000"]],
        "metadatas": [[{"id": "faq_1"}]],
    }
    mock_model = MagicMock()
    mock_model.generate_content.return_value = MagicMock(
        text="Maaf, saya tidak tahu mengenai hal tersebut."
    )

    engine = RAGEngine(vectorstore=mock_vs, model=mock_model)
    query = "Apakah ada kolam renang?"
    res = engine.generate_response(query)

    assert res["ditolak"] is True
    assert res["sumber"] == []
    assert f"{WHATSAPP_BASE_URL}?text=" in res["jawaban"]


def test_faq_json_integrity():
    """Validate data/faq.json structure and factual sync with landing page documentation."""
    faq_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "data",
        "faq.json",
    )
    with open(faq_path, "r", encoding="utf-8") as f:
        faqs = json.load(f)

    assert isinstance(faqs, list) and len(faqs) >= 20
    ids = [item["id"] for item in faqs]
    assert len(ids) == len(set(ids))
    for item in faqs:
        assert item.get("id")
        assert item.get("topik")
        assert item.get("pertanyaan")
        assert item.get("jawaban")

    by_id = {item["id"]: item for item in faqs}

    faq_3 = by_id["faq_3"]["jawaban"].lower()
    assert "air" in faq_3 and "token" in faq_3

    faq_13 = by_id["faq_13"]["jawaban"].lower()
    assert "bulanan" in faq_13
    assert "tidak melayani sewa harian" in faq_13

    faq_20 = by_id["faq_20"]["jawaban"]
    assert "Pak Yusuf" in faq_20
    assert "813-7195-8826" in faq_20
    assert WHATSAPP_BASE_URL in faq_20
    assert "Jl. Buraq" in faq_20
    assert "https://maps.app.goo.gl/PycGPbLDyoL2gSMo7" in faq_20

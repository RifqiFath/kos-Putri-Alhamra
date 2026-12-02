"""Unit tests for shared channel router (Telegram & WhatsApp Cloud API)."""

from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from src.channels.router import proses_pesan_kanal
import src.main as main
from src.rag.engine import WHATSAPP_BASE_URL


@pytest.fixture(scope="module")
def client():
    """Provide FastAPI TestClient with lifespan executed once per module."""
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def reset_channel_state(monkeypatch):
    """Reset runtime globals before each channel test."""
    main._rate_limit.clear()
    monkeypatch.setattr(main, "API_KEY", "")
    monkeypatch.setattr(main, "RATE_LIMIT_COUNT", 20)
    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "")
    monkeypatch.setattr(main, "TELEGRAM_CHAT_ID", "")
    monkeypatch.setattr(main, "WHATSAPP_VERIFY_TOKEN", "")
    monkeypatch.setattr(main, "WHATSAPP_ACCESS_TOKEN", "")
    monkeypatch.setattr(main, "WHATSAPP_PHONE_NUMBER_ID", "")
    monkeypatch.setattr(main, "WHATSAPP_API_VERSION", "v21.0")
    monkeypatch.setattr(main, "WEB_APP_URL", "https://alhamra.example.com")


def test_router_info_kos_with_and_without_rag():
    """info_kos uses rag_engine when available and falls back to WhatsApp link when None."""
    mock_rag = MagicMock()
    mock_rag.generate_response.return_value = {
        "jawaban": "Harga kamar sendiri Rp700.000 per bulan.",
        "sumber": ["faq_1"],
        "ditolak": False,
    }

    res_rag = proses_pesan_kanal(
        "Berapa harga kamar?",
        intent_fn=lambda _: {"intent": "info_kos", "keyakinan": 0.92},
        rag_engine=mock_rag,
    )
    assert res_rag["intent"] == "info_kos"
    assert res_rag["ditolak"] is False
    assert "700.000" in res_rag["balasan"]

    res_no_rag = proses_pesan_kanal(
        "Berapa harga kamar?",
        intent_fn=lambda _: {"intent": "info_kos", "keyakinan": 0.92},
        rag_engine=None,
    )
    assert res_no_rag["intent"] == "info_kos"
    assert res_no_rag["ditolak"] is False
    assert WHATSAPP_BASE_URL in res_no_rag["balasan"]


def test_router_laporan_tagihan_hubungi_luar_konteks_and_clarification():
    """proses_pesan_kanal routes laporan, tagihan, hubungi_pemilik, luar_konteks, and low confidence."""
    res_lap = proses_pesan_kanal(
        "Keran kamar mandi bocor",
        intent_fn=lambda _: {"intent": "laporan", "keyakinan": 0.91},
        web_app_url="https://alhamra.example.com",
    )
    assert res_lap["ditolak"] is False
    assert "https://alhamra.example.com/penghuni/lapor-kerusakan" in res_lap["balasan"]
    assert "foto" in res_lap["balasan"].lower()

    res_tag = proses_pesan_kanal(
        "Cek tagihan bulan ini",
        intent_fn=lambda _: {"intent": "tagihan", "keyakinan": 0.89},
        web_app_url="https://alhamra.example.com",
    )
    assert res_tag["ditolak"] is False
    assert "https://alhamra.example.com/penghuni/tagihan" in res_tag["balasan"]
    assert "bukti pembayaran" in res_tag["balasan"].lower()

    res_hub = proses_pesan_kanal(
        "Minta nomor WA Pak Yusuf",
        intent_fn=lambda _: {"intent": "hubungi_pemilik", "keyakinan": 0.94},
    )
    assert res_hub["ditolak"] is False
    assert "+62 813-7195-8826" in res_hub["balasan"]
    assert f"{WHATSAPP_BASE_URL}?text=" in res_hub["balasan"]

    res_ooc = proses_pesan_kanal(
        "Siapa juara piala dunia?",
        intent_fn=lambda _: {"intent": "luar_konteks", "keyakinan": 0.88},
    )
    assert res_ooc["ditolak"] is True
    assert f"{WHATSAPP_BASE_URL}?text=" in res_ooc["balasan"]

    res_low = proses_pesan_kanal(
        "hmm",
        intent_fn=lambda _: {"intent": "info_kos", "keyakinan": 0.45},
        ambang_keyakinan=0.7,
    )
    assert res_low["ditolak"] is False
    assert "1. Info Kos" in res_low["balasan"]
    assert "2. Laporan Kerusakan" in res_low["balasan"]


def test_webhook_telegram_missing_token_and_dynamic_chat_id(client, monkeypatch):
    """POST /api/v1/webhook_telegram requires token only and routes using dynamic chat.id."""
    res_unconf = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 1, "message": {"chat": {"id": 98765}, "text": "Keran air bocor"}},
    )
    assert res_unconf.status_code == 503
    assert res_unconf.json()["error"]["kode"] == "TELEGRAM_TIDAK_KONFIGURASI"

    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-demo")
    monkeypatch.setattr(main, "TELEGRAM_CHAT_ID", "")
    monkeypatch.setattr(main, "rag_engine", None)
    mock_post = MagicMock()
    monkeypatch.setattr(main.requests, "post", mock_post)

    res_ok = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 2, "message": {"chat": {"id": 98765}, "text": "Keran air kamar bocor"}},
    )
    assert res_ok.status_code == 200
    body = res_ok.json()
    assert body["ok"] is True
    assert body["balasan"]
    assert "intent" in body

    mock_post.assert_called_once()
    called_url = mock_post.call_args[0][0]
    called_json = mock_post.call_args[1]["json"]
    assert called_url == "https://api.telegram.org/botbot-token-demo/sendMessage"
    assert called_json["chat_id"] == "98765"


def test_webhook_whatsapp_verify(client, monkeypatch):
    """GET /api/v1/webhook_whatsapp validates hub.verify_token and returns hub.challenge."""
    monkeypatch.setattr(main, "WHATSAPP_VERIFY_TOKEN", "verify-alhamra-123")

    res_ok = client.get(
        "/api/v1/webhook_whatsapp",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": "verify-alhamra-123",
            "hub.challenge": "CHALLENGE_OK_99",
        },
    )
    assert res_ok.status_code == 200
    assert res_ok.text == "CHALLENGE_OK_99"

    res_fail = client.get(
        "/api/v1/webhook_whatsapp",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": "wrong-token",
            "hub.challenge": "CHALLENGE_OK_99",
        },
    )
    assert res_fail.status_code == 403
    assert res_fail.json()["error"]["kode"] == "VERIFIKASI_WEBHOOK_GAGAL"


def test_webhook_whatsapp_post_text_and_status_event(client, monkeypatch):
    """POST /api/v1/webhook_whatsapp replies via Graph API on text and ignores status events."""
    monkeypatch.setattr(main, "WHATSAPP_ACCESS_TOKEN", "wa-access-demo")
    monkeypatch.setattr(main, "WHATSAPP_PHONE_NUMBER_ID", "1234567890")
    monkeypatch.setattr(main, "rag_engine", None)
    mock_post = MagicMock()
    monkeypatch.setattr(main.requests, "post", mock_post)

    status_payload = {
        "object": "whatsapp_business_account",
        "entry": [{"changes": [{"value": {"statuses": [{"id": "wamid.1", "status": "delivered"}]}}]}],
    }
    res_status = client.post("/api/v1/webhook_whatsapp", json=status_payload)
    assert res_status.status_code == 200
    assert res_status.json() == {"ok": True, "diabaikan": True}
    mock_post.assert_not_called()

    text_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "from": "6281234567890",
                        "type": "text",
                        "text": {"body": "Mau cek tagihan sewa bulan ini"},
                    }]
                }
            }]
        }],
    }
    res_msg = client.post("/api/v1/webhook_whatsapp", json=text_payload)
    assert res_msg.status_code == 200
    body = res_msg.json()
    assert body["ok"] is True
    assert body["balasan"]
    assert "intent" in body

    mock_post.assert_called_once()
    called_url = mock_post.call_args[0][0]
    called_headers = mock_post.call_args[1]["headers"]
    called_json = mock_post.call_args[1]["json"]
    assert called_url == "https://graph.facebook.com/v21.0/1234567890/messages"
    assert called_headers["Authorization"] == "Bearer wa-access-demo"
    assert called_json["to"] == "6281234567890"
    assert called_json["text"]["body"] == body["balasan"]

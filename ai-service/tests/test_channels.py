"""Unit tests for shared channel router (Telegram & WhatsApp Cloud API)."""

import hashlib
import hmac
import json
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from src.channels.router import (
    format_telegram_html,
    format_whatsapp_text,
    proses_pesan_kanal,
    resolve_quick_button,
)
import src.main as main
from src.rag.engine import WHATSAPP_BASE_URL


@pytest.fixture(scope="module")
def client():
    """Provide FastAPI TestClient with lifespan executed once per module."""
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def reset_channel_state(monkeypatch):
    """Reset runtime globals and webhook dedup cache before each channel test."""
    main._rate_limit.clear()
    main.reset_webhook_dedup_cache()
    main.reset_metrics()
    monkeypatch.setattr(main, "API_KEY", "")
    monkeypatch.setattr(main, "RATE_LIMIT_COUNT", 20)
    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "")
    monkeypatch.setattr(main, "TELEGRAM_CHAT_ID", "")
    monkeypatch.setattr(main, "TELEGRAM_GUARD_CHAT_IDS", "")
    monkeypatch.setattr(main, "TELEGRAM_WEBHOOK_SECRET", "")
    monkeypatch.setattr(main, "WHATSAPP_VERIFY_TOKEN", "")
    monkeypatch.setattr(main, "WHATSAPP_ACCESS_TOKEN", "")
    monkeypatch.setattr(main, "WHATSAPP_PHONE_NUMBER_ID", "")
    monkeypatch.setattr(main, "WHATSAPP_API_VERSION", "v21.0")
    monkeypatch.setattr(main, "WHATSAPP_APP_SECRET", "")
    monkeypatch.setattr(main, "WHATSAPP_OWNER_PHONE", "")
    monkeypatch.setattr(main, "WHATSAPP_GUARD_PHONES", "")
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
    assert WHATSAPP_BASE_URL in res_hub["balasan"]
    assert "?text=" not in res_hub["balasan"]

    res_ooc = proses_pesan_kanal(
        "Siapa juara piala dunia?",
        intent_fn=lambda _: {"intent": "luar_konteks", "keyakinan": 0.88},
    )
    assert res_ooc["ditolak"] is True
    assert WHATSAPP_BASE_URL in res_ooc["balasan"]
    assert "?text=" not in res_ooc["balasan"]
    assert "piala dunia" not in res_ooc["balasan"].lower()

    res_low = proses_pesan_kanal(
        "hmm",
        intent_fn=lambda _: {"intent": "info_kos", "keyakinan": 0.45},
        ambang_keyakinan=0.7,
    )
    assert res_low["ditolak"] is False
    assert "1. Info Kos" in res_low["balasan"]
    assert "2. Laporan Kerusakan" in res_low["balasan"]
    assert WHATSAPP_BASE_URL in res_low["balasan"]
    assert "?text=" not in res_low["balasan"]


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

    typing_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendChatAction")]
    msg_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    assert len(typing_calls) == 1
    assert typing_calls[0].kwargs["json"] == {"chat_id": "98765", "action": "typing"}
    assert len(msg_calls) == 1
    called_url = msg_calls[0].args[0]
    called_json = msg_calls[0].kwargs["json"]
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


def test_webhook_telegram_start_command_and_secret(client, monkeypatch):
    """POST /api/v1/webhook_telegram greets /start directly and validates secret token when configured."""
    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-demo")
    monkeypatch.setattr(main, "TELEGRAM_WEBHOOK_SECRET", "tg-secret-99")
    mock_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_post)

    payload = {"update_id": 10, "message": {"chat": {"id": 55511}, "text": "/start"}}
    res_bad = client.post("/api/v1/webhook_telegram", json=payload)
    assert res_bad.status_code == 403
    assert res_bad.json()["error"]["kode"] == "VERIFIKASI_WEBHOOK_GAGAL"

    res_wrong = client.post(
        "/api/v1/webhook_telegram",
        json=payload,
        headers={"X-Telegram-Bot-Api-Secret-Token": "wrong"},
    )
    assert res_wrong.status_code == 403

    res_ok = client.post(
        "/api/v1/webhook_telegram",
        json=payload,
        headers={"X-Telegram-Bot-Api-Secret-Token": "tg-secret-99"},
    )
    assert res_ok.status_code == 200
    body = res_ok.json()
    assert body["ok"] is True
    assert body["intent"] == "command"
    assert "Alhamra AI" in body["balasan"]
    mock_post.assert_called_once()
    assert mock_post.call_args[1]["json"]["chat_id"] == "55511"


def test_webhook_whatsapp_app_secret_signature(client, monkeypatch):
    """POST /api/v1/webhook_whatsapp enforces X-Hub-Signature-256 when WHATSAPP_APP_SECRET is set."""
    monkeypatch.setattr(main, "WHATSAPP_APP_SECRET", "wa-secret-42")
    monkeypatch.setattr(main, "rag_engine", None)
    mock_post = MagicMock()
    monkeypatch.setattr(main.requests, "post", mock_post)

    payload_dict = {
        "object": "whatsapp_business_account",
        "entry": [{"changes": [{"value": {"statuses": [{"id": "wamid.1", "status": "delivered"}]}}]}],
    }
    raw_bytes = json.dumps(payload_dict).encode("utf-8")
    valid_sig = "sha256=" + hmac.new(b"wa-secret-42", raw_bytes, hashlib.sha256).hexdigest()

    res_bad = client.post(
        "/api/v1/webhook_whatsapp",
        content=raw_bytes,
        headers={"Content-Type": "application/json", "X-Hub-Signature-256": "sha256=deadbeef"},
    )
    assert res_bad.status_code == 403
    assert res_bad.json()["error"]["kode"] == "VERIFIKASI_WEBHOOK_GAGAL"

    res_ok = client.post(
        "/api/v1/webhook_whatsapp",
        content=raw_bytes,
        headers={"Content-Type": "application/json", "X-Hub-Signature-256": valid_sig},
    )
    assert res_ok.status_code == 200
    assert res_ok.json() == {"ok": True, "diabaikan": True}


def test_router_menu_choices_and_low_confidence_rag_fallback():
    """Menu inputs 1-4 resolve directly and low-confidence non-OOC messages try RAG before clarification."""
    mock_intent = MagicMock(return_value={"intent": "luar_konteks", "keyakinan": 0.99})

    for choice in ("1", "No 1"):
        res_1 = proses_pesan_kanal(
            choice,
            intent_fn=mock_intent,
            web_app_url="https://alhamra.example.com",
        )
        assert res_1["intent"] == "info_kos"
        assert res_1["ditolak"] is False
        assert "pertanyaan" in res_1["balasan"].lower()

    res_2 = proses_pesan_kanal("2", intent_fn=mock_intent, web_app_url="https://alhamra.example.com")
    assert res_2["intent"] == "laporan"
    assert "https://alhamra.example.com/penghuni/lapor-kerusakan" in res_2["balasan"]

    res_3 = proses_pesan_kanal("No 3", intent_fn=mock_intent, web_app_url="https://alhamra.example.com")
    assert res_3["intent"] == "tagihan"
    assert "https://alhamra.example.com/penghuni/tagihan" in res_3["balasan"]

    res_4 = proses_pesan_kanal("4", intent_fn=mock_intent, web_app_url="https://alhamra.example.com")
    assert res_4["intent"] == "hubungi_pemilik"
    assert "+62 813-7195-8826" in res_4["balasan"]
    mock_intent.assert_not_called()

    # Low-confidence info_kos falls back to RAG and succeeds when not rejected
    mock_rag_ok = MagicMock()
    mock_rag_ok.generate_response.return_value = {
        "jawaban": "Kos Putri Alhamra beralamat di Jl. Buraq, Simpang Baru, Pekanbaru.",
        "sumber": ["faq_23"],
        "ditolak": False,
    }
    res_rag_fallback = proses_pesan_kanal(
        "Alamat kosnya dimana?",
        intent_fn=lambda _: {"intent": "info_kos", "keyakinan": 0.65},
        rag_engine=mock_rag_ok,
        ambang_keyakinan=0.7,
    )
    assert res_rag_fallback["intent"] == "info_kos"
    assert res_rag_fallback["ditolak"] is False
    assert "Jl. Buraq" in res_rag_fallback["balasan"]

    # Gibberish / rejected low-confidence message shows clarification menu 1-4
    mock_rag_reject = MagicMock()
    mock_rag_reject.generate_response.return_value = {
        "jawaban": "Maaf, tidak ditemukan.",
        "sumber": [],
        "ditolak": True,
    }
    res_gibberish = proses_pesan_kanal(
        "Aoakaowkw",
        intent_fn=lambda _: {"intent": "luar_konteks", "keyakinan": 0.59},
        rag_engine=mock_rag_reject,
        ambang_keyakinan=0.7,
    )
    assert "1. Info Kos" in res_gibberish["balasan"]
    mock_rag_reject.generate_response.assert_not_called()

    res_uncertain_rejected = proses_pesan_kanal(
        "hmm?",
        intent_fn=lambda _: {"intent": "info_kos", "keyakinan": 0.55},
        rag_engine=mock_rag_reject,
        ambang_keyakinan=0.7,
    )
    assert "1. Info Kos" in res_uncertain_rejected["balasan"]
    mock_rag_reject.generate_response.assert_called_once()


def test_telegram_html_and_whatsapp_formatting(client, monkeypatch):
    """format_telegram_html/format_whatsapp_text format structured replies safely and webhook uses HTML with 400 fallback."""
    sample = (
        "Halo! Berikut infonya <kos> & fasilitas:\n\n"
        "1. Lokasi Kos\n"
        "• Alamat: Jl. Buraq, Pekanbaru\n"
        "• Peta: https://maps.app.goo.gl/PycGPbLDyoL2gSMo7\n\n"
        "2. Harga Sewa\n"
        "• Harga baru: Rp800.000/bulan"
    )
    tg_html = format_telegram_html(sample)
    assert "&lt;kos&gt; &amp; fasilitas:" in tg_html
    assert "<b>1. Lokasi Kos</b>" in tg_html
    assert "<b>2. Harga Sewa</b>" in tg_html
    assert "• <b>Alamat:</b> Jl. Buraq" in tg_html
    assert "• <b>Harga baru:</b> Rp800.000/bulan" in tg_html
    assert "• Peta: <b>" not in tg_html  # prefix before URL bolds Peta:, URL itself intact
    assert "https://maps.app.goo.gl/PycGPbLDyoL2gSMo7" in tg_html

    wa_text = format_whatsapp_text(sample)
    assert "*1. Lokasi Kos*" in wa_text
    assert "*2. Harga Sewa*" in wa_text
    assert format_whatsapp_text("Pesan satu baris biasa.") == "Pesan satu baris biasa."

    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-demo")
    mock_post = MagicMock(side_effect=[MagicMock(status_code=400), MagicMock(status_code=200)])
    monkeypatch.setattr(main.requests, "post", mock_post)

    res = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 99, "message": {"chat": {"id": 777}, "text": "/start"}},
    )
    assert res.status_code == 200
    assert mock_post.call_count == 2
    first_json = mock_post.call_args_list[0][1]["json"]
    second_json = mock_post.call_args_list[1][1]["json"]
    assert first_json["parse_mode"] == "HTML"
    assert "parse_mode" not in second_json


def test_webhook_telegram_and_whatsapp_deduplication(client, monkeypatch):
    """Duplicate Telegram update_id and WhatsApp message.id return duplikat=True without resending."""
    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-demo")
    monkeypatch.setattr(main, "rag_engine", None)
    mock_tg_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_tg_post)

    tg_payload = {"update_id": 77701, "message": {"chat": {"id": 44411}, "text": "/start"}}
    res_tg_1 = client.post("/api/v1/webhook_telegram", json=tg_payload)
    assert res_tg_1.status_code == 200
    assert res_tg_1.json()["ok"] is True
    assert res_tg_1.json()["intent"] == "command"
    assert mock_tg_post.call_count == 1

    res_tg_2 = client.post("/api/v1/webhook_telegram", json=tg_payload)
    assert res_tg_2.status_code == 200
    assert res_tg_2.json() == {"ok": True, "duplikat": True}
    assert mock_tg_post.call_count == 1

    monkeypatch.setattr(main, "WHATSAPP_ACCESS_TOKEN", "wa-access-demo")
    monkeypatch.setattr(main, "WHATSAPP_PHONE_NUMBER_ID", "1234567890")
    mock_wa_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_wa_post)

    wa_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "id": "wamid.dup-001",
                        "from": "6281234567890",
                        "type": "text",
                        "text": {"body": "Mau cek tagihan sewa bulan ini"},
                    }]
                }
            }]
        }],
    }
    res_wa_1 = client.post("/api/v1/webhook_whatsapp", json=wa_payload)
    assert res_wa_1.status_code == 200
    assert res_wa_1.json()["ok"] is True
    assert mock_wa_post.call_count == 1

    res_wa_2 = client.post("/api/v1/webhook_whatsapp", json=wa_payload)
    assert res_wa_2.status_code == 200
    assert res_wa_2.json() == {"ok": True, "duplikat": True}
    assert mock_wa_post.call_count == 1


def test_emergency_report_triggers_owner_telegram_alert(client, monkeypatch):
    """High-urgency reports set darurat=True and alert owner Telegram on both Telegram & WhatsApp webhooks."""
    from src.schemas import LaporanResponse

    res_high = proses_pesan_kanal(
        "Stop kontak kamar berasap dan bau gosong parah",
        intent_fn=lambda _: {"intent": "laporan", "keyakinan": 0.95},
        laporan_fn=lambda _: {"kategori": "listrik", "urgensi": "tinggi", "keyakinan": 0.93},
        web_app_url="https://alhamra.example.com",
    )
    assert res_high["darurat"] is True
    assert res_high["ringkasan_laporan"] == {"kategori": "listrik", "urgensi": "tinggi", "keyakinan": 0.93}
    assert "Listrik" in res_high["balasan"] and "TINGGI" in res_high["balasan"]
    assert "darurat" in res_high["balasan"].lower()

    res_low = proses_pesan_kanal(
        "Cat tembok sedikit terkelupas",
        intent_fn=lambda _: {"intent": "laporan", "keyakinan": 0.92},
        laporan_fn=lambda _: {"kategori": "lainnya", "urgensi": "rendah", "keyakinan": 0.85},
    )
    assert res_low["darurat"] is False
    assert res_low["ringkasan_laporan"]["urgensi"] == "rendah"

    # Webhook Telegram: high urgency sends reply to reporter + emergency alert to owner TELEGRAM_CHAT_ID
    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-demo")
    monkeypatch.setattr(main, "TELEGRAM_CHAT_ID", "999000")
    monkeypatch.setattr(main, "rag_engine", None)
    monkeypatch.setattr(
        main,
        "classify_intent",
        lambda req: {"intent": "laporan", "keyakinan": 0.95},
    )
    monkeypatch.setattr(
        main,
        "classify_laporan",
        lambda req: LaporanResponse(
            kategori="listrik",
            urgensi="tinggi",
            keyakinan=0.94,
            perlu_ditinjau=False,
            versi_model="laporan-v2-svc",
        ),
    )
    mock_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_post)

    res_tg_high = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 88001, "message": {"chat": {"id": 12345}, "text": "Stop kontak berasap bau gosong"}},
    )
    assert res_tg_high.status_code == 200
    msg_high_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    assert len(msg_high_calls) == 2
    chat_ids_called = [call.kwargs["json"]["chat_id"] for call in msg_high_calls]
    assert chat_ids_called == ["12345", "999000"]
    assert "ALERT DARURAT" in msg_high_calls[1].kwargs["json"]["text"]

    # Webhook Telegram: low urgency sends reply only (no owner alert)
    mock_post.reset_mock()
    monkeypatch.setattr(
        main,
        "classify_laporan",
        lambda req: LaporanResponse(
            kategori="lainnya",
            urgensi="rendah",
            keyakinan=0.88,
            perlu_ditinjau=False,
            versi_model="laporan-v2-svc",
        ),
    )
    res_tg_low = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 88002, "message": {"chat": {"id": 12345}, "text": "Cat dinding terkelupas"}},
    )
    assert res_tg_low.status_code == 200
    msg_low_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    assert len(msg_low_calls) == 1
    assert msg_low_calls[0].kwargs["json"]["chat_id"] == "12345"

    # Webhook WhatsApp: high urgency sends WhatsApp reply + Telegram owner alert
    monkeypatch.setattr(main, "WHATSAPP_ACCESS_TOKEN", "wa-access-demo")
    monkeypatch.setattr(main, "WHATSAPP_PHONE_NUMBER_ID", "1234567890")
    mock_post.reset_mock()
    monkeypatch.setattr(
        main,
        "classify_laporan",
        lambda req: LaporanResponse(
            kategori="air",
            urgensi="tinggi",
            keyakinan=0.91,
            perlu_ditinjau=False,
            versi_model="laporan-v2-svc",
        ),
    )
    wa_high_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "id": "wamid.alert-high-1",
                        "from": "6281234567890",
                        "type": "text",
                        "text": {"body": "Pipa air kamar mandi pecah membanjiri kamar"},
                    }]
                }
            }]
        }],
    }
    res_wa_high = client.post("/api/v1/webhook_whatsapp", json=wa_high_payload)
    assert res_wa_high.status_code == 200
    assert mock_post.call_count == 2
    assert "graph.facebook.com" in mock_post.call_args_list[0].args[0]
    assert "api.telegram.org" in mock_post.call_args_list[1].args[0]
    assert mock_post.call_args_list[1].kwargs["json"]["chat_id"] == "999000"
    assert "WhatsApp" in mock_post.call_args_list[1].kwargs["json"]["text"]

    # Webhook WhatsApp: low urgency sends WhatsApp reply only (no Telegram owner alert)
    mock_post.reset_mock()
    monkeypatch.setattr(
        main,
        "classify_laporan",
        lambda req: LaporanResponse(
            kategori="furnitur",
            urgensi="rendah",
            keyakinan=0.86,
            perlu_ditinjau=False,
            versi_model="laporan-v2-svc",
        ),
    )
    wa_low_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "id": "wamid.alert-low-2",
                        "from": "6281234567890",
                        "type": "text",
                        "text": {"body": "Gagang laci lemari sedikit longgar"},
                    }]
                }
            }]
        }],
    }
    res_wa_low = client.post("/api/v1/webhook_whatsapp", json=wa_low_payload)
    assert res_wa_low.status_code == 200
    assert mock_post.call_count == 1
    assert "graph.facebook.com" in mock_post.call_args_list[0].args[0]


def test_emergency_alert_multi_recipient_owner_and_guards_no_duplicate(client, monkeypatch):
    """Emergency alerts go to TELEGRAM_CHAT_ID + TELEGRAM_GUARD_CHAT_IDS uniquely without duplicating sender."""
    from src.schemas import LaporanResponse

    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-multi")
    monkeypatch.setattr(main, "TELEGRAM_CHAT_ID", "999000")
    monkeypatch.setattr(main, "TELEGRAM_GUARD_CHAT_IDS", "888001, 888002, 999000, 888001")
    monkeypatch.setattr(main, "WHATSAPP_ACCESS_TOKEN", "wa-access-multi")
    monkeypatch.setattr(main, "WHATSAPP_PHONE_NUMBER_ID", "1234567890")
    monkeypatch.setattr(main, "rag_engine", None)
    monkeypatch.setattr(
        main,
        "classify_intent",
        lambda req: {"intent": "laporan", "keyakinan": 0.96},
    )
    monkeypatch.setattr(
        main,
        "classify_laporan",
        lambda req: LaporanResponse(
            kategori="listrik",
            urgensi="tinggi",
            keyakinan=0.95,
            perlu_ditinjau=False,
            versi_model="laporan-v2-svc",
        ),
    )

    assert main._get_emergency_telegram_recipients() == ["999000", "888001", "888002"]
    assert main._get_emergency_telegram_recipients(exclude_chat_id="888001") == ["999000", "888002"]

    mock_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_post)

    # 1. Pelapor dari luar daftar penerima -> balasan ke pelapor + alert ke pemilik & 2 penjaga
    res_tg = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 99101, "message": {"chat": {"id": 55555}, "text": "Kabel listrik korslet percikan api"}},
    )
    assert res_tg.status_code == 200
    tg_msg_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    assert len(tg_msg_calls) == 4
    called_ids = [call.kwargs["json"]["chat_id"] for call in tg_msg_calls]
    assert called_ids == ["55555", "999000", "888001", "888002"]
    for alert_call in tg_msg_calls[1:]:
        assert "ALERT DARURAT" in alert_call.kwargs["json"]["text"]

    # 2. Jika pengirim adalah salah satu penjaga (888001) -> tidak dikirimi alert ganda
    mock_post.reset_mock()
    res_tg_guard = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 99102, "message": {"chat": {"id": 888001}, "text": "Stop kontak berasap bau gosong"}},
    )
    assert res_tg_guard.status_code == 200
    tg_guard_msg_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    assert len(tg_guard_msg_calls) == 3
    called_guard_ids = [call.kwargs["json"]["chat_id"] for call in tg_guard_msg_calls]
    assert called_guard_ids == ["888001", "999000", "888002"]

    # 3. Laporan darurat dari WhatsApp -> 1 balasan WA + 3 alert Telegram (pemilik + 2 penjaga)
    mock_post.reset_mock()
    wa_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "id": "wamid.multi-alert-1",
                        "from": "6281234567890",
                        "type": "text",
                        "text": {"body": "MCB jepret terus dan ada bau kabel terbakar"},
                    }]
                }
            }]
        }],
    }
    res_wa = client.post("/api/v1/webhook_whatsapp", json=wa_payload)
    assert res_wa.status_code == 200
    assert mock_post.call_count == 4
    assert "graph.facebook.com" in mock_post.call_args_list[0].args[0]
    tg_alert_ids = [call.kwargs["json"]["chat_id"] for call in mock_post.call_args_list[1:]]
    assert tg_alert_ids == ["999000", "888001", "888002"]


def test_webhook_photo_caption_and_cross_channel_emergency_alert(client, monkeypatch):
    """Telegram & WhatsApp photo captions trigger report classification and cross-channel TG+WA emergency alerts."""
    from src.schemas import LaporanResponse

    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-caption")
    monkeypatch.setattr(main, "TELEGRAM_CHAT_ID", "999000")
    monkeypatch.setattr(main, "TELEGRAM_GUARD_CHAT_IDS", "888001")
    monkeypatch.setattr(main, "WHATSAPP_ACCESS_TOKEN", "wa-access-caption")
    monkeypatch.setattr(main, "WHATSAPP_PHONE_NUMBER_ID", "1234567890")
    monkeypatch.setattr(main, "WHATSAPP_OWNER_PHONE", "628111111111")
    monkeypatch.setattr(main, "WHATSAPP_GUARD_PHONES", "628222222222")
    monkeypatch.setattr(main, "WEB_APP_URL", "https://alhamra.vercel.app")
    monkeypatch.setattr(main, "rag_engine", None)
    monkeypatch.setattr(main, "classify_intent", lambda req: {"intent": "laporan", "keyakinan": 0.96})
    monkeypatch.setattr(
        main,
        "classify_laporan",
        lambda req: LaporanResponse(
            kategori="listrik",
            urgensi="tinggi",
            keyakinan=0.95,
            perlu_ditinjau=False,
            versi_model="laporan-v2-svc",
        ),
    )

    mock_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_post)

    # 1. Telegram pesan foto dengan caption (tanpa field 'text')
    res_tg_photo = client.post(
        "/api/v1/webhook_telegram",
        json={
            "update_id": 77001,
            "message": {
                "chat": {"id": 44444},
                "photo": [{"file_id": "AgACAgUAAxkBAA"}],
                "caption": "Stop kontak kamar berasap dan keluar percikan api",
            },
        },
    )
    assert res_tg_photo.status_code == 200
    assert res_tg_photo.json()["ok"] is True
    assert res_tg_photo.json()["intent"] == "laporan"

    # 1 typing + 1 balasan pelapor (44444) + 2 alert TG (999000, 888001) + 2 alert WA (628111..., 628222...)
    tg_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    wa_calls = [c for c in mock_post.call_args_list if "graph.facebook.com" in c.args[0]]
    assert len(tg_calls) == 3
    assert len(wa_calls) == 2
    assert [c.kwargs["json"]["chat_id"] for c in tg_calls] == ["44444", "999000", "888001"]
    assert [c.kwargs["json"]["to"] for c in wa_calls] == ["628111111111", "628222222222"]
    assert "https://alhamra.vercel.app/pemilik/perbaikan" in tg_calls[1].kwargs["json"]["text"]
    assert "WIB" in tg_calls[1].kwargs["json"]["text"]
    assert "reply_markup" in tg_calls[1].kwargs["json"]
    assert "https://alhamra.vercel.app/pemilik/perbaikan" in wa_calls[0].kwargs["json"]["text"]["body"]
    assert "WIB" in wa_calls[0].kwargs["json"]["text"]["body"]

    # 2. WhatsApp pesan image dengan image.caption (tanpa field 'text')
    mock_post.reset_mock()
    wa_image_payload = {
        "object": "whatsapp_business_account",
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "id": "wamid.img-caption-1",
                        "from": "628999888777",
                        "type": "image",
                        "image": {
                            "id": "img-001",
                            "caption": "Pipa air kamar mandi pecah membanjiri lantai",
                        },
                    }]
                }
            }]
        }],
    }
    res_wa_img = client.post("/api/v1/webhook_whatsapp", json=wa_image_payload)
    assert res_wa_img.status_code == 200
    assert res_wa_img.json()["ok"] is True
    assert res_wa_img.json()["intent"] == "laporan"
    # 1 balasan WA pengirim + 2 alert TG + 2 alert WA pemilik/penjaga = 5 POST
    assert mock_post.call_count == 5
    tg_img_calls = [c for c in mock_post.call_args_list if "api.telegram.org" in c.args[0]]
    wa_img_calls = [c for c in mock_post.call_args_list if "graph.facebook.com" in c.args[0]]
    assert [c.kwargs["json"]["chat_id"] for c in tg_img_calls] == ["999000", "888001"]
    assert [c.kwargs["json"]["to"] for c in wa_img_calls] == ["628999888777", "628111111111", "628222222222"]


def test_webhook_telegram_admin_status_command(client, monkeypatch):
    """/status in Telegram returns AI health report only to registered owner/guard chat IDs."""
    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-status")
    monkeypatch.setattr(main, "TELEGRAM_CHAT_ID", "999000")
    monkeypatch.setattr(main, "TELEGRAM_GUARD_CHAT_IDS", "888001")

    mock_rag = MagicMock()
    mock_rag.vs.collection.count.return_value = 29
    mock_rag._response_cache = {"harga kamar": (0.0, {})}
    monkeypatch.setattr(main, "rag_engine", mock_rag)

    mock_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_post)

    # 1. Pemilik (999000) mengirim /status -> menerima laporan status AI lengkap dengan stempel WIB
    import re

    res_owner = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 77101, "message": {"chat": {"id": 999000}, "text": "/status"}},
    )
    assert res_owner.status_code == 200
    body_owner = res_owner.json()
    assert body_owner["ok"] is True
    assert body_owner["intent"] == "admin_status"
    assert "STATUS ALHAMRA AI SERVICE" in body_owner["balasan"]
    assert re.search(r"• Waktu: \d{2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2}:\d{2} WIB", body_owner["balasan"])
    assert "29 FAQ" in body_owner["balasan"]
    assert "TTL Cache RAG: 1" in body_owner["balasan"]
    assert "Hit Rate:" in body_owner["balasan"]
    assert "Traffic AI:" in body_owner["balasan"]
    assert "Urgensi Laporan:" in body_owner["balasan"]

    # 2. Penjaga terdaftar (888001) juga menerima /status
    res_guard = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 77102, "message": {"chat": {"id": 888001}, "text": "/status"}},
    )
    assert res_guard.status_code == 200
    assert res_guard.json()["intent"] == "admin_status"
    assert "STATUS ALHAMRA AI SERVICE" in res_guard.json()["balasan"]

    # 3. Pengirim non-admin (77777) -> hanya menerima sapaan umum tanpa bocoran status internal
    res_guest = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 77103, "message": {"chat": {"id": 77777}, "text": "/status"}},
    )
    assert res_guest.status_code == 200
    body_guest = res_guest.json()
    assert body_guest["ok"] is True
    assert body_guest["intent"] == "command"
    assert body_guest["balasan"] == main.TELEGRAM_WELCOME_MESSAGE
    assert "STATUS ALHAMRA AI SERVICE" not in body_guest["balasan"]


def test_emoji_and_symbol_only_messages_do_not_crash_router_or_webhook(client, monkeypatch):
    """Emoji/symbol-only messages never crash router/webhook, skip RAG, and return clarification menu 1-4."""
    mock_rag = MagicMock()

    def failing_intent(_):
        raise ValueError("Teks kosong setelah pembersihan")

    for simbol in ("👍", "???", "..."):
        res = proses_pesan_kanal(simbol, intent_fn=failing_intent, rag_engine=mock_rag)
        assert res["intent"] == "luar_konteks"
        assert res["keyakinan"] == 0.0
        assert res["ditolak"] is False
        assert "1. Info Kos" in res["balasan"]
        assert "4. Hubungi Pengelola" in res["balasan"]
    mock_rag.generate_response.assert_not_called()

    # End-to-end di /api/v1/webhook_telegram dengan classify_intent asli (yang melempar HTTP 400 untuk emoji/simbol)
    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-emoji")
    monkeypatch.setattr(main, "rag_engine", mock_rag)
    mock_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_post)

    for idx, simbol in enumerate(("👍", "???"), start=1):
        res_tg = client.post(
            "/api/v1/webhook_telegram",
            json={"update_id": 91000 + idx, "message": {"chat": {"id": 54321}, "text": simbol}},
        )
        assert res_tg.status_code == 200
        body = res_tg.json()
        assert body["ok"] is True
        assert "1. Info Kos" in body["balasan"]

    mock_rag.generate_response.assert_not_called()
    emoji_msg_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    assert len(emoji_msg_calls) == 2


def test_telegram_quick_buttons_reply_keyboard_inline_urls_and_typing(client, monkeypatch):
    """Telegram /start & /menu show 8-button Reply Keyboard in private only, quick buttons route accurately with typing & inline URLs."""
    # Verifikasi helper resolve_quick_button dengan & tanpa emoji
    assert resolve_quick_button("💰 Harga & Diskon")["mode"] == "rag"
    assert resolve_quick_button("Harga & Diskon")["mode"] == "rag"
    assert resolve_quick_button("🛏️ Fasilitas & Kamar")["mode"] == "rag"
    assert resolve_quick_button("🌐 Website & Katalog") == {"mode": "website"}
    assert resolve_quick_button("📞 Hubungi Pak Yusuf") == {"mode": "intent", "intent": "hubungi_pemilik"}
    assert resolve_quick_button("Pesan biasa bukan tombol") is None

    monkeypatch.setattr(main, "TELEGRAM_TOKEN", "bot-token-ux")
    monkeypatch.setattr(main, "WEB_APP_URL", "https://alhamra.vercel.app")
    mock_post = MagicMock(return_value=MagicMock(status_code=200))
    monkeypatch.setattr(main.requests, "post", mock_post)

    # a. /start dan /menu pada chat private menyertakan reply_markup keyboard 8 tombol cepat, sedangkan group TIDAK
    for idx, cmd in enumerate(("/start", "/menu"), start=1):
        mock_post.reset_mock()
        res_priv = client.post(
            "/api/v1/webhook_telegram",
            json={"update_id": 95000 + idx, "message": {"chat": {"id": 7001, "type": "private"}, "text": cmd}},
        )
        assert res_priv.status_code == 200
        assert res_priv.json()["intent"] == "command"
        assert mock_post.call_count == 1
        sent_json = mock_post.call_args.kwargs["json"]
        assert sent_json["reply_markup"] == main.TELEGRAM_REPLY_KEYBOARD
        flat_buttons = [btn for row in sent_json["reply_markup"]["keyboard"] for btn in row]
        assert len(flat_buttons) == 8
        assert sent_json["reply_markup"]["resize_keyboard"] is True
        assert sent_json["reply_markup"]["is_persistent"] is True

    mock_post.reset_mock()
    res_group = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 95010, "message": {"chat": {"id": -1007001, "type": "group"}, "text": "/menu"}},
    )
    assert res_group.status_code == 200
    assert mock_post.call_count == 1
    assert "reply_markup" not in mock_post.call_args.kwargs["json"]

    # b. Tap tombol "💰 Harga & Diskon" -> memanggil rag_engine langsung tanpa intent_fn + sendChatAction(typing) + sendMessage
    mock_rag = MagicMock()
    mock_rag.generate_response.return_value = {
        "jawaban": "Harga kamar Non-AC sendiri Rp800.000/bulan dengan diskon multi-bulan.",
        "sumber": ["faq_1", "faq_26"],
        "ditolak": False,
    }
    mock_intent = MagicMock(side_effect=AssertionError("intent_fn tidak boleh dipanggil untuk tombol cepat"))
    mock_laporan = MagicMock(side_effect=AssertionError("laporan_fn tidak boleh dipanggil untuk label tombol"))
    monkeypatch.setattr(main, "rag_engine", mock_rag)
    monkeypatch.setattr(main, "classify_intent", mock_intent)
    monkeypatch.setattr(main, "classify_laporan", mock_laporan)

    mock_post.reset_mock()
    res_harga = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 95020, "message": {"chat": {"id": 7001, "type": "private"}, "text": "💰 Harga & Diskon"}},
    )
    assert res_harga.status_code == 200
    assert res_harga.json()["intent"] == "info_kos"
    assert "Rp800.000" in res_harga.json()["balasan"]
    mock_intent.assert_not_called()
    mock_rag.generate_response.assert_called_once_with(
        "Berapa harga sewa kamar dan diskon bayar beberapa bulan sekaligus?"
    )
    typing_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendChatAction")]
    msg_calls = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")]
    assert len(typing_calls) == 1
    assert typing_calls[0].kwargs["json"] == {"chat_id": "7001", "action": "typing"}
    assert len(msg_calls) == 1
    assert "reply_markup" not in msg_calls[0].kwargs["json"]

    # c. Tap tombol "🌐 Website & Katalog" -> 0 token Gemini + 2 inline URL button (Landing Page & Katalog Kamar)
    mock_rag.reset_mock()
    mock_post.reset_mock()
    res_web = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 95030, "message": {"chat": {"id": 7001, "type": "private"}, "text": "🌐 Website & Katalog"}},
    )
    assert res_web.status_code == 200
    assert res_web.json()["intent"] == "info_kos"
    assert "https://alhamra.vercel.app" in res_web.json()["balasan"]
    assert "https://alhamra.vercel.app/kamar" in res_web.json()["balasan"]
    mock_rag.generate_response.assert_not_called()
    mock_intent.assert_not_called()
    web_msg = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")][0]
    assert web_msg.kwargs["json"]["reply_markup"] == {
        "inline_keyboard": [
            [{"text": "🏠 Buka Landing Page Kos", "url": "https://alhamra.vercel.app"}],
            [{"text": "🛏️ Lihat Katalog Kamar", "url": "https://alhamra.vercel.app/kamar"}],
        ]
    }

    # d. Tap tombol "📞 Hubungi Pak Yusuf", "🔧 Lapor Kerusakan", dan "💳 Tagihan & Bayar" -> inline URL button sesuai
    mock_post.reset_mock()
    res_wa_btn = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 95040, "message": {"chat": {"id": 7001, "type": "private"}, "text": "📞 Hubungi Pak Yusuf"}},
    )
    assert res_wa_btn.status_code == 200
    assert res_wa_btn.json()["intent"] == "hubungi_pemilik"
    wa_btn_msg = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")][0]
    assert wa_btn_msg.kwargs["json"]["reply_markup"] == {
        "inline_keyboard": [
            [{"text": "💬 Chat WhatsApp Pak Yusuf", "url": WHATSAPP_BASE_URL}]
        ]
    }

    mock_post.reset_mock()
    res_lap_btn = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 95050, "message": {"chat": {"id": 7001, "type": "private"}, "text": "🔧 Lapor Kerusakan"}},
    )
    assert res_lap_btn.status_code == 200
    assert res_lap_btn.json()["intent"] == "laporan"
    mock_laporan.assert_not_called()
    lap_btn_msg = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")][0]
    assert lap_btn_msg.kwargs["json"]["reply_markup"] == {
        "inline_keyboard": [
            [{"text": "🔧 Buka Form Lapor Kerusakan", "url": "https://alhamra.vercel.app/penghuni/lapor-kerusakan"}]
        ]
    }

    mock_post.reset_mock()
    res_tag_btn = client.post(
        "/api/v1/webhook_telegram",
        json={"update_id": 95060, "message": {"chat": {"id": 7001, "type": "private"}, "text": "💳 Tagihan & Bayar"}},
    )
    assert res_tag_btn.status_code == 200
    assert res_tag_btn.json()["intent"] == "tagihan"
    tag_btn_msg = [c for c in mock_post.call_args_list if c.args[0].endswith("/sendMessage")][0]
    assert tag_btn_msg.kwargs["json"]["reply_markup"] == {
        "inline_keyboard": [
            [{"text": "💳 Buka Menu Tagihan", "url": "https://alhamra.vercel.app/penghuni/tagihan"}]
        ]
    }

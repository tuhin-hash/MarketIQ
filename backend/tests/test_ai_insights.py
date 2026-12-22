"""Tests for AI insights generation (deterministic fallback and mocked Ollama path)."""

from unittest.mock import MagicMock, patch

from sqlalchemy.orm import Session

from app.services.ai_insights_service import generate_and_persist_insights


def test_deterministic_fallback_when_ollama_unreachable(db_session: Session):
    with patch("app.services.ai_insights_service.probe_ollama_status") as mock_probe:
        mock_probe.return_value = {
            "ollama_enabled": True,
            "ollama_reachable": False,
            "configured_model": "llama3.2",
            "active_mode": "analytics_fallback",
            "status_message": "Simulated unreachable",
        }
        overview = generate_and_persist_insights(db_session, use_ollama=True)
        assert overview["engine"]["active_mode"] == "analytics_fallback"
        assert len(overview["insights"]) >= 5
        assert all(i["source"] == "analytics_fallback" for i in overview["insights"])
        assert len(overview["budget_reallocation"]) >= 2


def test_ollama_refinement_preserves_structure_when_available(db_session: Session):
    fake_resp = MagicMock()
    fake_resp.raise_for_status.return_value = None
    fake_resp.json.return_value = {
        "response": '[{"index": 0, "recommendation": "Pause weak ad sets immediately and re-test focused high-intent copy with tighter frequency caps."}]'
    }
    fake_client = MagicMock()
    fake_client.__enter__.return_value.post.return_value = fake_resp

    with (
        patch("app.services.ai_insights_service.probe_ollama_status") as mock_probe,
        patch("app.services.ai_insights_service.httpx.Client", return_value=fake_client),
    ):
        mock_probe.return_value = {
            "ollama_enabled": True,
            "ollama_reachable": True,
            "configured_model": "llama3.2",
            "active_mode": "ollama",
            "status_message": "Connected",
        }
        overview = generate_and_persist_insights(db_session, use_ollama=True)
        assert any(i["source"] == "ollama" for i in overview["insights"])
        assert any("Pause weak ad sets immediately" in i["recommendation"] for i in overview["insights"])

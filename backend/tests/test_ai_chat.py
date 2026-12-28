from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _mock_auth_user():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={"full_name": "Test Student"},
    )
    mock_auth_client = MagicMock()
    mock_auth_client.auth.get_user.return_value = SimpleNamespace(user=mock_user)
    return mock_auth_client


def test_ai_chat_requires_token():
    response = client.post("/api/v1/ai/chat", json={"message": "Explain recursion"})
    assert response.status_code == 401


def test_ai_chat_rejects_empty_message():
    with patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()):
        response = client.post(
            "/api/v1/ai/chat",
            json={"message": "   "},
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert response.status_code == 422


def test_ai_chat_returns_503_when_api_key_missing():
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.ai.get_settings", return_value=SimpleNamespace(GEMINI_API_KEY="", GEMINI_MODEL="gemini-2.5-flash")),
    ):
        response = client.post(
            "/api/v1/ai/chat",
            json={"message": "What is Big-O notation?"},
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert response.status_code == 503
    assert "not configured" in response.json()["detail"].lower()


def test_ai_chat_academic_and_history_succeeds():
    mock_gemini = MagicMock()
    mock_gemini.models.generate_content.return_value = SimpleNamespace(
        text="Big-O notation describes the upper bound of an algorithm's runtime growth."
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.ai._get_gemini_client", return_value=(mock_gemini, "gemini-2.5-flash")),
    ):
        response = client.post(
            "/api/v1/ai/chat",
            json={
                "message": "What is Big-O notation?",
                "history": [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello!"}],
            },
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    data = response.json()
    assert "Big-O notation" in data["reply"]
    assert data["model"] == "gemini-2.5-flash"


def test_ai_chat_handles_rate_limit():
    mock_gemini = MagicMock()
    mock_gemini.models.generate_content.side_effect = Exception("429 RESOURCE_EXHAUSTED quota exceeded")

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.ai._get_gemini_client", return_value=(mock_gemini, "gemini-2.5-flash")),
    ):
        response = client.post(
            "/api/v1/ai/chat",
            json={"message": "Write a binary search in Python."},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 429
    assert "rate limit" in response.json()["detail"].lower()


def test_ai_chat_handles_unavailable_service():
    mock_gemini = MagicMock()
    mock_gemini.models.generate_content.side_effect = Exception("Connection timeout")

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.ai._get_gemini_client", return_value=(mock_gemini, "gemini-2.5-flash")),
    ):
        response = client.post(
            "/api/v1/ai/chat",
            json={"message": "Explain OOP inheritance."},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 502
    assert "temporarily unavailable" in response.json()["detail"].lower()

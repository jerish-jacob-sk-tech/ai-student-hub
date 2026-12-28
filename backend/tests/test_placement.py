from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _mock_auth_user():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={},
    )
    mock_auth_client = MagicMock()
    mock_auth_client.auth.get_user.return_value = SimpleNamespace(user=mock_user)
    return mock_auth_client


def test_placement_questions_requires_token():
    assert client.get("/api/v1/placement/questions").status_code == 401


def test_placement_questions_filters_by_category():
    with patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()):
        res = client.get(
            "/api/v1/placement/questions?category=aptitude",
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 200
    assert all(q["category"] == "aptitude" for q in res.json())


def test_save_attempt_calculates_percentage():
    mock_db = MagicMock()
    mock_db.table.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[{"id": "att-1", "category": "aptitude", "score": 3, "total_questions": 4, "percentage": 75.0}]
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.placement.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.post(
            "/api/v1/placement/attempts",
            json={"category": "aptitude", "score": 3, "total_questions": 4},
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 201
    assert res.json()["percentage"] == 75.0

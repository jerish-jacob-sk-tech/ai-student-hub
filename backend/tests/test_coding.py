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


def test_coding_problems_requires_token():
    assert client.get("/api/v1/coding/problems").status_code == 401


def test_coding_problems_returns_list():
    with patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()):
        res = client.get("/api/v1/coding/problems", headers={"Authorization": "Bearer valid-jwt"})
    assert res.status_code == 200
    assert len(res.json()) >= 3


def test_run_code_requires_external_sandbox():
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.coding.os.getenv", return_value=""),
    ):
        res = client.post(
            "/api/v1/coding/run",
            json={"problem_id": "sum-two-numbers", "language": "python", "code": "print(1)"},
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 503
    assert "never executed directly" in res.json()["detail"].lower()


def test_save_submission_succeeds():
    mock_db = MagicMock()
    mock_db.table.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "id": "sub-1",
                "problem_id": "sum-two-numbers",
                "problem_title": "Sum of Two Numbers",
                "language": "python",
                "status": "saved",
            }
        ]
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.coding.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.post(
            "/api/v1/coding/submissions",
            json={
                "problem_id": "sum-two-numbers",
                "problem_title": "Sum of Two Numbers",
                "language": "python",
                "code": "print(11)",
            },
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 201
    assert res.json()["problem_id"] == "sum-two-numbers"

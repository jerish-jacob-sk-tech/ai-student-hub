from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_dashboard_summary_requires_token():
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 401


def test_dashboard_summary_returns_counts_and_lists():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={},
    )
    mock_auth_client = MagicMock()
    mock_auth_client.auth.get_user.return_value = SimpleNamespace(user=mock_user)

    mock_user_client = MagicMock()
    mock_table = mock_user_client.table.return_value
    mock_table.select.return_value.eq.return_value.limit.return_value.execute.return_value = SimpleNamespace(
        count=3
    )
    mock_table.select.return_value.eq.return_value.order.return_value.limit.return_value.execute.return_value = (
        SimpleNamespace(data=[])
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=mock_auth_client),
        patch("app.api.v1.dashboard.get_supabase_user_client", return_value=mock_user_client),
    ):
        response = client.get(
            "/api/v1/dashboard/summary",
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    data = response.json()
    assert data["stats"]["documents"] == 3
    assert data["stats"]["notes"] == 3
    assert data["recent_activities"] == []
    assert data["upcoming_assignments"] == []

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


def test_notifications_list_requires_token():
    assert client.get("/api/v1/notifications").status_code == 401


def test_notifications_list_counts_unread():
    mock_db = MagicMock()
    mock_db.table.return_value.select.return_value.eq.return_value.order.return_value.limit.return_value.execute.return_value = (
        SimpleNamespace(
            data=[
                {"id": "n-1", "title": "Assignment due", "is_read": False},
                {"id": "n-2", "title": "Old alert", "is_read": True},
            ]
        )
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.notifications.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.get("/api/v1/notifications", headers={"Authorization": "Bearer valid-jwt"})
    assert res.status_code == 200
    assert res.json()["unread_count"] == 1
    assert len(res.json()["items"]) == 2


def test_mark_all_read_succeeds():
    mock_db = MagicMock()
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.notifications.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.post(
            "/api/v1/notifications/read-all",
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_preferences_update_requires_token():
    assert client.patch("/api/v1/notifications/preferences", json={"notify_exams": False}).status_code == 401


def test_preferences_update_succeeds():
    mock_db = MagicMock()
    mock_db.table.return_value.upsert.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "user_id": "11111111-1111-1111-1111-111111111111",
                "notify_assignments": True,
                "notify_exams": False,
                "notify_study": True,
                "notify_community": True,
                "show_community_on_dashboard": True,
                "show_upcoming_on_dashboard": True,
            }
        ]
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.notifications.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.patch(
            "/api/v1/notifications/preferences",
            json={"notify_exams": False},
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 200
    assert res.json()["notify_exams"] is False

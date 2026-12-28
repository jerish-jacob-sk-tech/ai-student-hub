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


def test_planner_sessions_requires_token():
    assert client.get("/api/v1/planner/sessions").status_code == 401


def test_planner_timetable_requires_token():
    assert client.get("/api/v1/planner/timetable").status_code == 401


def test_assignments_marks_overdue():
    mock_db = MagicMock()
    mock_db.table.return_value.select.return_value.eq.return_value.order.return_value.execute.return_value = (
        SimpleNamespace(
            data=[
                {
                    "id": "a-1",
                    "subject": "DBMS",
                    "title": "ER Diagram",
                    "due_date": "2020-01-01",
                    "status": "pending",
                }
            ]
        )
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.planner.get_supabase_user_client", return_value=mock_db),
    ):
        response = client.get(
            "/api/v1/planner/assignments",
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    assert response.json()[0]["status"] == "overdue"


def test_generate_study_plan_succeeds():
    mock_db = MagicMock()
    mock_db.table.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "id": "plan-1",
                "title": "Finals Plan",
                "plan_type": "weekly",
                "goal": "Revise DSA and OS",
                "ai_schedule": "Day 1: Arrays & Linked Lists (2h)",
            }
        ]
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.planner.get_supabase_user_client", return_value=mock_db),
        patch(
            "app.api.v1.planner._generate_text_with_gemini",
            return_value="Day 1: Arrays & Linked Lists (2h)",
        ),
    ):
        response = client.post(
            "/api/v1/planner/plans/generate",
            json={
                "title": "Finals Plan",
                "plan_type": "weekly",
                "subjects": ["DSA", "OS"],
                "goal": "Revise DSA and OS",
                "hours_per_day": 2.0,
            },
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 201
    assert "Arrays" in response.json()["ai_schedule"]


def test_notifications_requires_token():
    assert client.get("/api/v1/planner/notifications").status_code == 401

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


def test_courses_requires_token():
    assert client.get("/api/v1/courses").status_code == 401


def test_create_course_marks_completed_at_100():
    mock_db = MagicMock()
    mock_db.table.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "id": "c-1",
                "course_type": "college",
                "title": "DBMS",
                "subject_code": "CS301",
                "semester": "Semester 5",
                "progress_percent": 100,
                "status": "completed",
            }
        ]
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.courses.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.post(
            "/api/v1/courses",
            json={
                "course_type": "college",
                "title": "DBMS",
                "subject_code": "CS301",
                "semester": "Semester 5",
                "progress_percent": 100,
            },
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 201
    assert res.json()["status"] == "completed"


def test_delete_course_succeeds():
    mock_db = MagicMock()
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.courses.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.delete(
            "/api/v1/courses/c-1",
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 200
    assert res.json()["status"] == "deleted"

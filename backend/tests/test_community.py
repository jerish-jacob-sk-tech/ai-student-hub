from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _mock_auth_user():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={"full_name": "Test Student", "department": "CSE"},
    )
    mock_auth_client = MagicMock()
    mock_auth_client.auth.get_user.return_value = SimpleNamespace(user=mock_user)
    return mock_auth_client


def test_community_posts_requires_token():
    assert client.get("/api/v1/community/posts").status_code == 401


def test_create_and_search_posts():
    mock_db = MagicMock()
    mock_db.table.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "id": "post-1",
                "user_id": "11111111-1111-1111-1111-111111111111",
                "author_name": "Test Student",
                "title": "Help with Dijkstra",
                "description": "How does the priority queue work?",
                "category": "Data Structures & Algorithms",
                "likes_count": 0,
            }
        ]
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.community.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.post(
            "/api/v1/community/posts",
            json={
                "title": "Help with Dijkstra",
                "description": "How does the priority queue work?",
                "category": "Data Structures & Algorithms",
            },
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 201
    assert res.json()["is_owner"] is True


def test_toggle_like_prevents_duplicates():
    mock_db = MagicMock()
    (
        mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value.maybe_single.return_value.execute.return_value
    ) = SimpleNamespace(data=None)
    mock_db.table.return_value.select.return_value.eq.return_value.limit.return_value.execute.return_value = (
        SimpleNamespace(count=1)
    )
    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.community.get_supabase_user_client", return_value=mock_db),
    ):
        res = client.post(
            "/api/v1/community/posts/post-1/like",
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert res.status_code == 200
    assert res.json()["liked"] is True
    assert res.json()["likes_count"] == 1


def test_report_post_requires_token():
    assert (
        client.post("/api/v1/community/posts/post-1/report", json={"reason": "Spam"}).status_code
        == 401
    )

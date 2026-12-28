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


def test_study_notes_requires_token():
    response = client.get("/api/v1/study/notes")
    assert response.status_code == 401


def test_generate_notes_succeeds():
    mock_db = MagicMock()
    mock_db.table.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "id": "note-1",
                "user_id": "11111111-1111-1111-1111-111111111111",
                "document_id": "doc-1",
                "title": "DSA Notes — Concise",
                "note_type": "concise",
                "topic": "Stacks",
                "content": "- Stack is LIFO (p. 2)",
                "page_references": [1, 2],
            }
        ]
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.study.get_supabase_user_client", return_value=mock_db),
        patch(
            "app.api.v1.study._load_owned_document_context",
            return_value=({"id": "doc-1", "title": "DSA Notes"}, "[Page 2] Stack is LIFO", [1, 2]),
        ),
        patch(
            "app.api.v1.study.generate_study_notes",
            return_value="- Stack is LIFO (p. 2)",
        ),
    ):
        response = client.post(
            "/api/v1/study/notes/generate",
            json={"document_id": "doc-1", "note_type": "concise", "topic": "Stacks"},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 201
    data = response.json()
    assert data["note_type"] == "concise"
    assert data["page_references"] == [1, 2]


def test_submit_quiz_calculates_score():
    mock_db = MagicMock()
    (
        mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value.order.return_value.execute.return_value
    ) = SimpleNamespace(
        data=[
            {
                "id": "q-1",
                "question_index": 0,
                "question_type": "mcq",
                "question_text": "What order does a stack use?",
                "options": ["FIFO", "LIFO", "Random", "Sorted"],
                "correct_answer": "LIFO",
                "explanation": "Last In, First Out.",
                "topic": "Stacks",
            },
            {
                "id": "q-2",
                "question_index": 1,
                "question_type": "true_false",
                "question_text": "A queue is LIFO.",
                "options": ["True", "False"],
                "correct_answer": "False",
                "explanation": "A queue is FIFO.",
                "topic": "Queues",
            },
        ]
    )
    mock_db.table.return_value.insert.return_value.execute.return_value = SimpleNamespace(
        data=[{"id": "attempt-1"}]
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.study.get_supabase_user_client", return_value=mock_db),
    ):
        response = client.post(
            "/api/v1/study/quizzes/quiz-1/submit",
            json={"answers": {"q-1": "LIFO", "q-2": "True"}},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    data = response.json()
    assert data["score"] == 1
    assert data["total_questions"] == 2
    assert data["percentage"] == 50.0
    assert data["topic_breakdown"]["Stacks"]["correct"] == 1
    assert data["topic_breakdown"]["Queues"]["correct"] == 0


def test_flashcards_requires_token():
    response = client.get("/api/v1/study/flashcards")
    assert response.status_code == 401


def test_performance_identifies_weak_topics():
    mock_db = MagicMock()
    (
        mock_db.table.return_value.select.return_value.eq.return_value.order.return_value.limit.return_value.execute.return_value
    ) = SimpleNamespace(
        data=[
            {
                "id": "a-1",
                "quiz_id": "quiz-1",
                "score": 1,
                "total_questions": 2,
                "percentage": 50.0,
                "topic_breakdown": {
                    "Stacks": {"correct": 1, "total": 1},
                    "Queues": {"correct": 0, "total": 1},
                },
                "completed_at": "2026-12-28T10:00:00Z",
            }
        ]
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.study.get_supabase_user_client", return_value=mock_db),
    ):
        response = client.get(
            "/api/v1/study/performance",
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    data = response.json()
    assert data["total_attempts"] == 1
    assert "Queues" in data["weak_topics"]
    assert "Stacks" not in data["weak_topics"]

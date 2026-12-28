from io import BytesIO
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app
from app.services.rag import chunk_pages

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


def test_chunk_pages_preserves_page_numbers():
    pages = [(1, "A" * 1200), (2, "Page two content about algorithms.")]
    chunks = chunk_pages(pages, chunk_size=500, chunk_overlap=100)
    assert len(chunks) >= 3
    assert chunks[0]["page_number"] == 1
    assert chunks[-1]["page_number"] == 2
    assert "algorithms" in chunks[-1]["content"]


def test_list_documents_requires_token():
    response = client.get("/api/v1/documents")
    assert response.status_code == 401


def test_upload_rejects_non_pdf():
    with patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()):
        response = client.post(
            "/api/v1/documents/upload",
            files={"file": ("notes.txt", BytesIO(b"hello world"), "text/plain")},
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert response.status_code == 400
    assert "only pdf" in response.json()["detail"].lower()


def test_upload_rejects_invalid_pdf_header():
    with patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()):
        response = client.post(
            "/api/v1/documents/upload",
            files={"file": ("fake.pdf", BytesIO(b"not a real pdf"), "application/pdf")},
            headers={"Authorization": "Bearer valid-jwt"},
        )
    assert response.status_code == 400
    assert "header" in response.json()["detail"].lower()


def test_query_requires_token():
    response = client.post("/api/v1/documents/query", json={"question": "What is a stack?"})
    assert response.status_code == 401


def test_query_returns_not_found_when_no_matches():
    mock_db = MagicMock()
    mock_db.rpc.return_value.execute.return_value = SimpleNamespace(data=[])

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.documents.get_supabase_user_client", return_value=mock_db),
        patch("app.api.v1.documents.generate_embeddings", return_value=[[0.1] * 768]),
    ):
        response = client.post(
            "/api/v1/documents/query",
            json={"question": "What is the capital of Mars?"},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    data = response.json()
    assert data["grounded"] is False
    assert data["sources"] == []
    assert "could not find" in data["answer"].lower()


def test_query_returns_grounded_answer_with_sources():
    mock_db = MagicMock()
    mock_db.rpc.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "document_id": "doc-1",
                "document_title": "DSA Notes",
                "file_name": "dsa_notes.pdf",
                "page_number": 4,
                "chunk_index": 2,
                "content": "A stack follows the LIFO (Last In, First Out) principle.",
                "similarity": 0.89,
            }
        ]
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.documents.get_supabase_user_client", return_value=mock_db),
        patch("app.api.v1.documents.generate_embeddings", return_value=[[0.1] * 768]),
        patch(
            "app.api.v1.documents.generate_rag_answer",
            return_value=("A stack uses LIFO [DSA Notes, p. 4].", "gemini-3.5-flash-lite"),
        ),
    ):
        response = client.post(
            "/api/v1/documents/query",
            json={"question": "How does a stack work?", "document_ids": ["doc-1"]},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    data = response.json()
    assert data["grounded"] is True
    assert len(data["sources"]) == 1
    assert data["sources"][0]["page_number"] == 4
    assert data["sources"][0]["document_title"] == "DSA Notes"


def test_delete_document_denies_missing_or_unowned():
    mock_db = MagicMock()
    (
        mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value.maybe_single.return_value.execute.return_value
    ) = SimpleNamespace(data=None)

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.documents.get_supabase_user_client", return_value=mock_db),
    ):
        response = client.delete(
            "/api/v1/documents/other-users-doc",
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 404


def test_delete_owned_document_succeeds():
    mock_db = MagicMock()
    (
        mock_db.table.return_value.select.return_value.eq.return_value.eq.return_value.maybe_single.return_value.execute.return_value
    ) = SimpleNamespace(data={"id": "doc-1", "storage_path": "user-1/doc-1_notes.pdf"})

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=_mock_auth_user()),
        patch("app.api.v1.documents.get_supabase_user_client", return_value=mock_db),
    ):
        response = client.delete(
            "/api/v1/documents/doc-1",
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    assert response.json()["status"] == "deleted"

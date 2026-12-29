import re
import uuid
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import get_settings
from app.core.supabase import get_supabase_user_client
from app.schemas.documents import (
    DocumentProcessRequest,
    DocumentResponse,
    RagQueryRequest,
    RagQueryResponse,
    RagSource,
)
from app.services.rag import (
    chunk_pages,
    extract_pdf_pages,
    generate_embeddings,
    generate_rag_answer,
)

router = APIRouter(prefix="/documents", tags=["documents"])

NOT_FOUND_MESSAGE = "I could not find the answer to this question in your selected study materials."


def _sanitize_filename(name: str) -> str:
    base = re.sub(r"[^a-zA-Z0-9._-]", "_", name or "document.pdf")
    if not base.lower().endswith(".pdf"):
        base += ".pdf"
    return base[:120]


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[DocumentResponse]:
    """List all study material PDFs owned by the authenticated student."""
    client = get_supabase_user_client(current_user.access_token)
    result = (
        client.table("documents")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return [DocumentResponse(**row) for row in (result.data or [])]


@router.post("/process", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
def process_uploaded_pdf(
    payload: DocumentProcessRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> DocumentResponse:
    """Process a PDF already uploaded directly to Supabase Storage (supports up to 10 MB on Vercel)."""
    settings = get_settings()
    if not payload.storage_path.startswith(f"{current_user.id}/"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this storage path.",
        )

    max_bytes = settings.MAX_PDF_SIZE_MB * 1024 * 1024
    if payload.file_size > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"PDF exceeds the maximum allowed size of {settings.MAX_PDF_SIZE_MB} MB.",
        )

    doc_id = str(uuid.uuid4())
    safe_name = _sanitize_filename(payload.file_name)
    client = get_supabase_user_client(current_user.access_token)

    try:
        pdf_bytes = client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).download(payload.storage_path)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to download PDF from Supabase Storage: {exc}",
        ) from exc

    if not pdf_bytes or not pdf_bytes.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or empty PDF file.",
        )

    doc_row = {
        "id": doc_id,
        "user_id": current_user.id,
        "title": payload.title.strip() or "Untitled PDF",
        "file_name": safe_name,
        "storage_path": payload.storage_path,
        "file_size": len(pdf_bytes),
        "mime_type": "application/pdf",
        "page_count": 0,
        "status": "processing",
        "error_message": "",
    }
    insert_res = client.table("documents").insert(doc_row).execute()
    created = (insert_res.data or [doc_row])[0]

    try:
        pages = extract_pdf_pages(pdf_bytes)
        if not pages:
            raise ValueError("No readable text found in this PDF (it may be scanned or image-only).")

        chunks = chunk_pages(pages)
        embeddings = generate_embeddings([c["content"] for c in chunks])

        chunk_rows: list[dict[str, Any]] = []
        for chunk, emb in zip(chunks, embeddings, strict=True):
            chunk_rows.append(
                {
                    "document_id": doc_id,
                    "user_id": current_user.id,
                    "chunk_index": chunk["chunk_index"],
                    "page_number": chunk["page_number"],
                    "content": chunk["content"],
                    "embedding": emb,
                }
            )

        for i in range(0, len(chunk_rows), 50):
            client.table("document_chunks").insert(chunk_rows[i : i + 50]).execute()

        update_res = (
            client.table("documents")
            .update({"status": "completed", "page_count": len(pages), "error_message": ""})
            .eq("id", doc_id)
            .eq("user_id", current_user.id)
            .execute()
        )
        return DocumentResponse(**(update_res.data or [{**created, "status": "completed", "page_count": len(pages)}])[0])
    except Exception as exc:
        error_msg = str(exc)[:400]
        client.table("documents").update(
            {"status": "failed", "error_message": error_msg}
        ).eq("id", doc_id).eq("user_id", current_user.id).execute()
        return DocumentResponse(**{**created, "status": "failed", "error_message": error_msg})


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_and_process_pdf(
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> DocumentResponse:
    """Upload a PDF to Supabase Storage, extract text, chunk, embed, and store vectors."""
    settings = get_settings()
    filename = file.filename or "document.pdf"
    content_type = (file.content_type or "").lower()

    if not filename.lower().endswith(".pdf") and content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files are allowed.",
        )

    pdf_bytes = await file.read()
    max_bytes = settings.MAX_PDF_SIZE_MB * 1024 * 1024
    if not pdf_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded PDF file is empty.",
        )
    if len(pdf_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"PDF exceeds the maximum allowed size of {settings.MAX_PDF_SIZE_MB} MB.",
        )

    if not pdf_bytes.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF file header.",
        )

    safe_name = _sanitize_filename(filename)
    doc_id = str(uuid.uuid4())
    storage_path = f"{current_user.id}/{doc_id}_{safe_name}"
    title = filename.rsplit(".", 1)[0].replace("_", " ").strip() or "Untitled PDF"

    client = get_supabase_user_client(current_user.access_token)

    # 1. Upload PDF to private Supabase Storage bucket
    try:
        client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).upload(
            path=storage_path,
            file=pdf_bytes,
            file_options={"content-type": "application/pdf"},
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to upload PDF to Supabase Storage: {exc}",
        ) from exc

    # 2. Insert document record with initial status='processing'
    doc_row = {
        "id": doc_id,
        "user_id": current_user.id,
        "title": title,
        "file_name": safe_name,
        "storage_path": storage_path,
        "file_size": len(pdf_bytes),
        "mime_type": "application/pdf",
        "page_count": 0,
        "status": "processing",
        "error_message": "",
    }
    insert_res = client.table("documents").insert(doc_row).execute()
    created = (insert_res.data or [doc_row])[0]

    # 3. Extract text, chunk, generate Gemini embeddings, store in pgvector
    try:
        pages = extract_pdf_pages(pdf_bytes)
        if not pages:
            raise ValueError("No readable text found in this PDF (it may be scanned or image-only).")

        chunks = chunk_pages(pages)
        embeddings = generate_embeddings([c["content"] for c in chunks])

        chunk_rows: list[dict[str, Any]] = []
        for chunk, emb in zip(chunks, embeddings, strict=True):
            chunk_rows.append(
                {
                    "document_id": doc_id,
                    "user_id": current_user.id,
                    "chunk_index": chunk["chunk_index"],
                    "page_number": chunk["page_number"],
                    "content": chunk["content"],
                    "embedding": emb,
                }
            )

        # Insert chunks in batches
        for i in range(0, len(chunk_rows), 50):
            client.table("document_chunks").insert(chunk_rows[i : i + 50]).execute()

        update_res = (
            client.table("documents")
            .update({"status": "completed", "page_count": len(pages), "error_message": ""})
            .eq("id", doc_id)
            .eq("user_id", current_user.id)
            .execute()
        )
        return DocumentResponse(**(update_res.data or [{**created, "status": "completed", "page_count": len(pages)}])[0])
    except Exception as exc:
        error_msg = str(exc)[:400]
        client.table("documents").update(
            {"status": "failed", "error_message": error_msg}
        ).eq("id", doc_id).eq("user_id", current_user.id).execute()
        return DocumentResponse(**{**created, "status": "failed", "error_message": error_msg})


@router.delete("/{document_id}", status_code=status.HTTP_200_OK)
def delete_document(
    document_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    """Delete an owned PDF, its Storage object, and all associated chunks/embeddings."""
    settings = get_settings()
    client = get_supabase_user_client(current_user.access_token)

    lookup = (
        client.table("documents")
        .select("id, storage_path")
        .eq("id", document_id)
        .eq("user_id", current_user.id)
        .maybe_single()
        .execute()
    )
    if not lookup.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied.",
        )

    storage_path = lookup.data.get("storage_path")
    if storage_path:
        try:
            client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).remove([storage_path])
        except Exception:
            pass

    # ON DELETE CASCADE removes associated document_chunks rows automatically
    client.table("documents").delete().eq("id", document_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": document_id}


@router.post("/query", response_model=RagQueryResponse)
def query_documents(
    payload: RagQueryRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> RagQueryResponse:
    """Perform pgvector similarity search scoped to owned PDFs and generate a grounded answer."""
    settings = get_settings()
    client = get_supabase_user_client(current_user.access_token)

    # 1. Embed the student's question
    try:
        query_embedding = generate_embeddings([payload.question])[0]
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to generate question embedding. Check backend GEMINI_API_KEY.",
        ) from exc

    # 2. Vector similarity search via Supabase RPC (auth.uid() enforced inside SQL)
    rpc_params: dict[str, Any] = {
        "query_embedding": query_embedding,
        "match_count": payload.match_count,
        "match_threshold": payload.match_threshold,
        "filter_document_ids": payload.document_ids or None,
    }
    try:
        rpc_res = client.rpc("match_document_chunks", rpc_params).execute()
        matches = rpc_res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Vector search failed. Ensure migration 002_rag_pgvector.sql has been executed in Supabase.",
        ) from exc

    if not matches:
        return RagQueryResponse(
            answer=NOT_FOUND_MESSAGE,
            sources=[],
            model=settings.GEMINI_MODEL,
            grounded=False,
        )

    # 3. Generate grounded answer using Gemini
    try:
        history_dicts = [{"role": h.role, "content": h.content} for h in payload.history]
        answer, model_name = generate_rag_answer(
            question=payload.question,
            retrieved_chunks=matches,
            history=history_dicts,
        )
    except Exception as exc:
        err_text = str(exc).lower()
        if "429" in err_text or "quota" in err_text or "rate limit" in err_text:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="AI service rate limit exceeded. Please wait a moment and try again.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI service is temporarily unavailable. Please try again shortly.",
        ) from exc

    sources = [
        RagSource(
            document_id=str(m["document_id"]),
            document_title=str(m.get("document_title") or m.get("file_name") or "Document"),
            file_name=str(m.get("file_name") or "document.pdf"),
            page_number=int(m.get("page_number") or 1),
            chunk_index=int(m.get("chunk_index") or 0),
            similarity=round(float(m.get("similarity") or 0.0), 3),
            excerpt=str(m.get("content") or "")[:240],
        )
        for m in matches
    ]

    return RagQueryResponse(
        answer=answer or NOT_FOUND_MESSAGE,
        sources=sources,
        model=model_name,
        grounded=True,
    )

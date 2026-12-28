from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase_user_client
from app.schemas.study import (
    FlashcardGenerateRequest,
    FlashcardResponse,
    FlashcardUpdateRequest,
    NoteGenerateRequest,
    NoteResponse,
    PerformanceResponse,
    QuestionFeedback,
    QuizDetailResponse,
    QuizGenerateRequest,
    QuizQuestionResponse,
    QuizSubmitRequest,
    QuizSubmitResponse,
    QuizSummaryResponse,
)
from app.services.study import (
    build_context_from_chunks,
    generate_flashcards_from_text,
    generate_quiz_questions,
    generate_study_notes,
)

router = APIRouter(prefix="/study", tags=["study"])


def _load_owned_document_context(
    client: Any, user_id: str, document_id: str
) -> tuple[dict[str, Any], str, list[int]]:
    doc_res = (
        client.table("documents")
        .select("id, title, file_name, status")
        .eq("id", document_id)
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
    )
    if not doc_res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied.",
        )

    chunks_res = (
        client.table("document_chunks")
        .select("page_number, content")
        .eq("document_id", document_id)
        .eq("user_id", user_id)
        .order("chunk_index")
        .limit(60)
        .execute()
    )
    chunks = chunks_res.data or []
    if not chunks:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This document has no extracted text yet. Please upload a readable PDF.",
        )

    context_text, pages = build_context_from_chunks(chunks)
    return doc_res.data, context_text, pages


# ---------- NOTES ----------
@router.get("/notes", response_model=list[NoteResponse])
def list_notes(current_user: AuthenticatedUser = Depends(get_current_user)) -> list[NoteResponse]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("study_notes")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return [NoteResponse(**row) for row in (res.data or [])]


@router.post("/notes/generate", response_model=NoteResponse, status_code=status.HTTP_201_CREATED)
def create_notes(
    payload: NoteGenerateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> NoteResponse:
    client = get_supabase_user_client(current_user.access_token)
    doc, context_text, pages = _load_owned_document_context(
        client, current_user.id, payload.document_id
    )
    doc_title = doc.get("title") or doc.get("file_name") or "Study Material"

    try:
        content = generate_study_notes(doc_title, context_text, payload.note_type, payload.topic)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to generate notes: {exc}",
        ) from exc

    row = {
        "user_id": current_user.id,
        "document_id": payload.document_id,
        "title": f"{doc_title} — {payload.note_type.replace('_', ' ').title()}",
        "note_type": payload.note_type,
        "topic": payload.topic,
        "content": content,
        "page_references": pages,
    }
    res = client.table("study_notes").insert(row).execute()
    return NoteResponse(**(res.data or [row])[0])


@router.delete("/notes/{note_id}")
def delete_note(
    note_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("study_notes").delete().eq("id", note_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": note_id}


# ---------- QUIZZES ----------
@router.get("/quizzes", response_model=list[QuizSummaryResponse])
def list_quizzes(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[QuizSummaryResponse]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("quizzes")
        .select("id, document_id, title, topic, difficulty, question_count, created_at")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return [QuizSummaryResponse(**row) for row in (res.data or [])]


@router.get("/quizzes/{quiz_id}", response_model=QuizDetailResponse)
def get_quiz(
    quiz_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> QuizDetailResponse:
    client = get_supabase_user_client(current_user.access_token)
    quiz_res = (
        client.table("quizzes")
        .select("*")
        .eq("id", quiz_id)
        .eq("user_id", current_user.id)
        .maybe_single()
        .execute()
    )
    if not quiz_res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    q_res = (
        client.table("quiz_questions")
        .select("*")
        .eq("quiz_id", quiz_id)
        .eq("user_id", current_user.id)
        .order("question_index")
        .execute()
    )
    questions = [QuizQuestionResponse(**q) for q in (q_res.data or [])]
    return QuizDetailResponse(**quiz_res.data, questions=questions)


@router.post("/quizzes/generate", response_model=QuizDetailResponse, status_code=status.HTTP_201_CREATED)
def create_quiz(
    payload: QuizGenerateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> QuizDetailResponse:
    client = get_supabase_user_client(current_user.access_token)
    doc, context_text, _ = _load_owned_document_context(
        client, current_user.id, payload.document_id
    )
    doc_title = doc.get("title") or doc.get("file_name") or "Study Material"

    try:
        generated_questions = generate_quiz_questions(
            doc_title=doc_title,
            context_text=context_text,
            difficulty=payload.difficulty,
            question_count=payload.question_count,
            question_types=list(payload.question_types),
            topic=payload.topic,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to generate quiz: {exc}",
        ) from exc

    quiz_row = {
        "user_id": current_user.id,
        "document_id": payload.document_id,
        "title": f"{payload.topic or doc_title} Quiz ({payload.difficulty.title()})",
        "topic": payload.topic or doc_title,
        "difficulty": payload.difficulty,
        "question_count": len(generated_questions),
    }
    quiz_res = client.table("quizzes").insert(quiz_row).execute()
    created_quiz = quiz_res.data[0]
    quiz_id = created_quiz["id"]

    q_rows = [
        {**q, "quiz_id": quiz_id, "user_id": current_user.id}
        for q in generated_questions
    ]
    inserted_qs = client.table("quiz_questions").insert(q_rows).execute()
    questions = [QuizQuestionResponse(**q) for q in (inserted_qs.data or [])]
    return QuizDetailResponse(**created_quiz, questions=questions)


@router.post("/quizzes/{quiz_id}/submit", response_model=QuizSubmitResponse)
def submit_quiz(
    quiz_id: str,
    payload: QuizSubmitRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> QuizSubmitResponse:
    client = get_supabase_user_client(current_user.access_token)
    q_res = (
        client.table("quiz_questions")
        .select("*")
        .eq("quiz_id", quiz_id)
        .eq("user_id", current_user.id)
        .order("question_index")
        .execute()
    )
    questions = q_res.data or []
    if not questions:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found.")

    score = 0
    feedback: list[QuestionFeedback] = []
    topic_breakdown: dict[str, dict[str, int]] = {}

    for q in questions:
        qid = str(q["id"])
        user_ans = str(payload.answers.get(qid, "")).strip()
        correct_ans = str(q["correct_answer"]).strip()
        is_correct = user_ans.lower() == correct_ans.lower() and bool(user_ans)
        if is_correct:
            score += 1

        topic = str(q.get("topic") or "General")
        bucket = topic_breakdown.setdefault(topic, {"correct": 0, "total": 0})
        bucket["total"] += 1
        if is_correct:
            bucket["correct"] += 1

        feedback.append(
            QuestionFeedback(
                question_id=qid,
                user_answer=user_ans,
                correct_answer=correct_ans,
                is_correct=is_correct,
                explanation=str(q.get("explanation") or ""),
                topic=topic,
            )
        )

    total = len(questions)
    percentage = round((score / total) * 100, 1) if total > 0 else 0.0

    attempt_row = {
        "quiz_id": quiz_id,
        "user_id": current_user.id,
        "score": score,
        "total_questions": total,
        "percentage": percentage,
        "answers": payload.answers,
        "topic_breakdown": topic_breakdown,
    }
    attempt_res = client.table("quiz_attempts").insert(attempt_row).execute()
    attempt_id = str((attempt_res.data or [{"id": ""}])[0].get("id", ""))

    return QuizSubmitResponse(
        attempt_id=attempt_id,
        quiz_id=quiz_id,
        score=score,
        total_questions=total,
        percentage=percentage,
        topic_breakdown=topic_breakdown,
        feedback=feedback,
    )


@router.get("/performance", response_model=PerformanceResponse)
def get_performance(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> PerformanceResponse:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("quiz_attempts")
        .select("id, quiz_id, score, total_questions, percentage, topic_breakdown, completed_at")
        .eq("user_id", current_user.id)
        .order("completed_at", desc=True)
        .limit(20)
        .execute()
    )
    attempts = res.data or []
    total_attempts = len(attempts)
    avg_pct = (
        round(sum(float(a.get("percentage") or 0) for a in attempts) / total_attempts, 1)
        if total_attempts > 0
        else 0.0
    )

    agg: dict[str, dict[str, int]] = {}
    for attempt in attempts:
        breakdown = attempt.get("topic_breakdown") or {}
        if isinstance(breakdown, dict):
            for topic, vals in breakdown.items():
                if not isinstance(vals, dict):
                    continue
                b = agg.setdefault(topic, {"correct": 0, "total": 0})
                b["correct"] += int(vals.get("correct") or 0)
                b["total"] += int(vals.get("total") or 0)

    topic_performance: list[dict[str, Any]] = []
    weak_topics: list[str] = []
    for topic, vals in agg.items():
        t_pct = round((vals["correct"] / vals["total"]) * 100, 1) if vals["total"] > 0 else 0.0
        topic_performance.append(
            {
                "topic": topic,
                "correct": vals["correct"],
                "total": vals["total"],
                "percentage": t_pct,
            }
        )
        if t_pct < 60.0:
            weak_topics.append(topic)

    topic_performance.sort(key=lambda x: x["percentage"])
    recommendations = [
        f"Revise '{t}' using Flashcards or Detailed Notes, then retry a Medium quiz."
        for t in weak_topics[:3]
    ]

    return PerformanceResponse(
        total_attempts=total_attempts,
        average_percentage=avg_pct,
        recent_attempts=attempts[:10],
        topic_performance=topic_performance,
        weak_topics=weak_topics,
        recommendations=recommendations,
    )


# ---------- FLASHCARDS ----------
@router.get("/flashcards", response_model=list[FlashcardResponse])
def list_flashcards(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[FlashcardResponse]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("flashcards")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return [FlashcardResponse(**row) for row in (res.data or [])]


@router.post("/flashcards/generate", response_model=list[FlashcardResponse], status_code=status.HTTP_201_CREATED)
def create_flashcards(
    payload: FlashcardGenerateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[FlashcardResponse]:
    client = get_supabase_user_client(current_user.access_token)
    doc, context_text, _ = _load_owned_document_context(
        client, current_user.id, payload.document_id
    )
    doc_title = doc.get("title") or doc.get("file_name") or "Study Material"

    try:
        cards = generate_flashcards_from_text(doc_title, context_text, payload.count, payload.topic)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to generate flashcards: {exc}",
        ) from exc

    rows = [{**c, "user_id": current_user.id, "document_id": payload.document_id} for c in cards]
    res = client.table("flashcards").insert(rows).execute()
    return [FlashcardResponse(**row) for row in (res.data or [])]


@router.patch("/flashcards/{card_id}", response_model=FlashcardResponse)
def update_flashcard(
    card_id: str,
    payload: FlashcardUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> FlashcardResponse:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("flashcards")
        .update({"needs_revision": payload.needs_revision})
        .eq("id", card_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Flashcard not found.")
    return FlashcardResponse(**res.data[0])


@router.delete("/flashcards/{card_id}")
def delete_flashcard(
    card_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("flashcards").delete().eq("id", card_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": card_id}

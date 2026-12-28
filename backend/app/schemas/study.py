from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


NoteType = Literal["concise", "detailed", "chapter_wise", "concepts", "revision"]
QuizDifficulty = Literal["easy", "medium", "hard"]
QuestionType = Literal["mcq", "true_false", "fill_blank"]


class NoteGenerateRequest(BaseModel):
    document_id: str
    note_type: NoteType = "concise"
    topic: str = Field(default="", max_length=200)


class NoteResponse(BaseModel):
    id: str
    user_id: str
    document_id: str | None = None
    title: str
    note_type: str
    topic: str = ""
    content: str
    page_references: list[int] = Field(default_factory=list)
    created_at: datetime | None = None


class QuizGenerateRequest(BaseModel):
    document_id: str
    topic: str = Field(default="", max_length=200)
    difficulty: QuizDifficulty = "medium"
    question_count: int = Field(default=5, ge=1, le=15)
    question_types: list[QuestionType] = Field(default_factory=lambda: ["mcq", "true_false", "fill_blank"])

    @field_validator("question_types")
    @classmethod
    def non_empty_types(cls, value: list[QuestionType]) -> list[QuestionType]:
        if not value:
            raise ValueError("Select at least one question type.")
        return value


class QuizQuestionResponse(BaseModel):
    id: str
    question_index: int
    question_type: QuestionType
    question_text: str
    options: list[str] = Field(default_factory=list)
    correct_answer: str
    explanation: str = ""
    topic: str = ""


class QuizSummaryResponse(BaseModel):
    id: str
    document_id: str | None = None
    title: str
    topic: str = ""
    difficulty: str
    question_count: int
    created_at: datetime | None = None


class QuizDetailResponse(QuizSummaryResponse):
    questions: list[QuizQuestionResponse] = Field(default_factory=list)


class QuizSubmitRequest(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)


class QuestionFeedback(BaseModel):
    question_id: str
    user_answer: str
    correct_answer: str
    is_correct: bool
    explanation: str
    topic: str


class QuizSubmitResponse(BaseModel):
    attempt_id: str
    quiz_id: str
    score: int
    total_questions: int
    percentage: float
    topic_breakdown: dict[str, dict[str, int]]
    feedback: list[QuestionFeedback]


class PerformanceResponse(BaseModel):
    total_attempts: int
    average_percentage: float
    recent_attempts: list[dict]
    topic_performance: list[dict]
    weak_topics: list[str]
    recommendations: list[str]


class FlashcardGenerateRequest(BaseModel):
    document_id: str
    topic: str = Field(default="", max_length=200)
    count: int = Field(default=6, ge=1, le=15)


class FlashcardResponse(BaseModel):
    id: str
    document_id: str | None = None
    topic: str = ""
    front: str
    back: str
    page_number: int | None = None
    needs_revision: bool = False
    created_at: datetime | None = None


class FlashcardUpdateRequest(BaseModel):
    needs_revision: bool

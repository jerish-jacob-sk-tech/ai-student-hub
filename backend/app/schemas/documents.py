from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.ai import ChatMessage


class DocumentProcessRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    file_name: str = Field(..., min_length=1, max_length=160)
    storage_path: str = Field(..., min_length=3, max_length=300)
    file_size: int = Field(default=0, ge=0)


class DocumentResponse(BaseModel):
    id: str
    user_id: str
    title: str
    file_name: str
    storage_path: str
    file_size: int = 0
    mime_type: str = "application/pdf"
    page_count: int = 0
    status: Literal["pending", "processing", "completed", "failed"] = "pending"
    error_message: str = ""
    created_at: datetime | None = None
    updated_at: datetime | None = None


class RagSource(BaseModel):
    document_id: str
    document_title: str
    file_name: str
    page_number: int
    chunk_index: int
    similarity: float
    excerpt: str


class RagQueryRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    document_ids: list[str] = Field(default_factory=list, max_length=20)
    history: list[ChatMessage] = Field(default_factory=list, max_length=12)
    match_count: int = Field(default=5, ge=1, le=10)
    match_threshold: float = Field(default=0.35, ge=0.0, le=1.0)

    @field_validator("question")
    @classmethod
    def validate_question(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Question cannot be empty or whitespace.")
        return cleaned


class RagQueryResponse(BaseModel):
    answer: str
    sources: list[RagSource]
    model: str
    grounded: bool

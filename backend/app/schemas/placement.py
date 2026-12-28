from pydantic import BaseModel, Field


class PlacementAttemptCreate(BaseModel):
    category: str = Field(default="mixed", max_length=60)
    score: int = Field(..., ge=0)
    total_questions: int = Field(..., ge=1)


class PlacementGenerateRequest(BaseModel):
    category: str = Field(..., min_length=2, max_length=60)
    topic: str = Field(default="", max_length=120)
    count: int = Field(default=3, ge=1, le=10)


class HrNoteUpsert(BaseModel):
    question: str = Field(..., min_length=3, max_length=300)
    answer: str = Field(default="", max_length=2000)

from pydantic import BaseModel, Field


class PostCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(..., min_length=5, max_length=3000)
    category: str = Field(default="General", min_length=2, max_length=60)


class PostUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=160)
    description: str | None = Field(default=None, min_length=5, max_length=3000)
    category: str | None = Field(default=None, min_length=2, max_length=60)


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=1500)
    parent_id: str | None = None


class ReportCreate(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)

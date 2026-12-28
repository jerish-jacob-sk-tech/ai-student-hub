from datetime import datetime
from pydantic import BaseModel, Field


class ProfileResponse(BaseModel):
    id: str
    full_name: str = ""
    email: str = ""
    department: str = ""
    college: str = ""
    avatar_url: str = ""
    created_at: datetime | None = None


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    department: str | None = Field(default=None, max_length=120)
    college: str | None = Field(default=None, max_length=160)
    avatar_url: str | None = Field(default=None, max_length=500)

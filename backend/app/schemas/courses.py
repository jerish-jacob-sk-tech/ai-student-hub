from typing import Literal

from pydantic import BaseModel, Field


CourseType = Literal["college", "online"]
CourseStatus = Literal["ongoing", "completed", "pending"]


class CourseCreate(BaseModel):
    course_type: CourseType = "college"
    title: str = Field(..., min_length=1, max_length=160)
    subject_code: str = Field(default="", max_length=40)
    semester: str = Field(default="Semester 1", max_length=40)
    faculty: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=1000)
    course_url: str = Field(default="", max_length=500)
    notes: str = Field(default="", max_length=2000)
    progress_percent: int = Field(default=0, ge=0, le=100)
    status: CourseStatus = "ongoing"


class CourseUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=160)
    subject_code: str | None = Field(default=None, max_length=40)
    semester: str | None = Field(default=None, max_length=40)
    faculty: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    course_url: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=2000)
    progress_percent: int | None = Field(default=None, ge=0, le=100)
    status: CourseStatus | None = None

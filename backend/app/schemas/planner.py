from typing import Literal

from pydantic import BaseModel, Field


DayOfWeek = Literal["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
AssignmentStatus = Literal["pending", "completed", "overdue"]


class StudySessionCreate(BaseModel):
    subject: str = Field(..., min_length=1, max_length=120)
    goal: str = Field(default="", max_length=300)
    duration_minutes: int = Field(default=45, ge=5, le=480)
    scheduled_date: str | None = None


class StudySessionUpdate(BaseModel):
    subject: str | None = Field(default=None, max_length=120)
    goal: str | None = Field(default=None, max_length=300)
    duration_minutes: int | None = Field(default=None, ge=5, le=480)
    completed: bool | None = None


class ScheduleGenerateRequest(BaseModel):
    title: str = Field(default="Weekly Study Plan", max_length=160)
    plan_type: Literal["daily", "weekly"] = "weekly"
    subjects: list[str] = Field(..., min_length=1, max_length=15)
    goal: str = Field(default="", max_length=400)
    hours_per_day: float = Field(default=2.0, ge=0.5, le=12.0)


class TimetableCreate(BaseModel):
    day_of_week: DayOfWeek
    subject: str = Field(..., min_length=1, max_length=120)
    faculty_name: str = Field(default="", max_length=120)
    classroom: str = Field(default="", max_length=80)
    start_time: str = Field(..., min_length=4, max_length=10)
    end_time: str = Field(..., min_length=4, max_length=10)


class AssignmentCreate(BaseModel):
    subject: str = Field(..., min_length=1, max_length=120)
    title: str = Field(..., min_length=1, max_length=160)
    description: str = Field(default="", max_length=500)
    due_date: str = Field(..., min_length=8, max_length=20)
    status: AssignmentStatus = "pending"


class AssignmentUpdate(BaseModel):
    subject: str | None = Field(default=None, max_length=120)
    title: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=500)
    due_date: str | None = None
    status: AssignmentStatus | None = None


class ExamCreate(BaseModel):
    subject: str = Field(..., min_length=1, max_length=120)
    exam_date: str = Field(..., min_length=8, max_length=20)
    syllabus_topics: str = Field(default="", max_length=1000)
    completed_percent: int = Field(default=0, ge=0, le=100)


class ExamUpdate(BaseModel):
    completed_percent: int | None = Field(default=None, ge=0, le=100)
    syllabus_topics: str | None = Field(default=None, max_length=1000)


class NotificationReadUpdate(BaseModel):
    is_read: bool = True

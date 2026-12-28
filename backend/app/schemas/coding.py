from typing import Literal

from pydantic import BaseModel, Field


CodingLanguage = Literal["python", "java", "c", "cpp"]
SubmissionStatus = Literal["saved", "passed", "failed", "error"]


class CodeRunRequest(BaseModel):
    problem_id: str
    language: CodingLanguage = "python"
    code: str = Field(..., min_length=1, max_length=20000)


class SubmissionCreate(BaseModel):
    problem_id: str
    problem_title: str = Field(..., min_length=1, max_length=160)
    language: CodingLanguage = "python"
    code: str = Field(..., min_length=1, max_length=20000)
    status: SubmissionStatus = "saved"
    passed_tests: int = Field(default=0, ge=0)
    total_tests: int = Field(default=0, ge=0)
    execution_time_ms: int | None = None
    output: str = Field(default="", max_length=4000)

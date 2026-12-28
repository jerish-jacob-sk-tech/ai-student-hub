from fastapi import APIRouter, Depends, HTTPException, status
from google import genai
from google.genai import types

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import get_settings
from app.schemas.ai import ChatRequest, ChatResponse

router = APIRouter(prefix="/ai", tags=["ai"])

STUDENT_SYSTEM_INSTRUCTION = (
    "You are AI Student Hub's friendly, encouraging, and clear academic assistant. "
    "Help students understand concepts step by step, solve programming and math problems clearly, "
    "provide concise code examples when helpful, and suggest good study strategies. "
    "Keep explanations accurate, well-structured, and easy to follow."
)


def _get_gemini_client() -> tuple[genai.Client, str]:
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini API key is not configured on the backend server.",
        )
    client = genai.Client(api_key=settings.GEMINI_API_KEY)
    return client, settings.GEMINI_MODEL


@router.post("/chat", response_model=ChatResponse)
def chat_with_assistant(
    payload: ChatRequest,
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> ChatResponse:
    """Generate a student-focused AI response via Google Gemini (authenticated)."""
    client, model_name = _get_gemini_client()

    contents: list[types.Content] = []
    for item in payload.history:
        gemini_role = "model" if item.role == "assistant" else "user"
        contents.append(
            types.Content(
                role=gemini_role,
                parts=[types.Part.from_text(text=item.content)],
            )
        )

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=payload.message)],
        )
    )

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=STUDENT_SYSTEM_INSTRUCTION,
            ),
        )
    except Exception as exc:
        err_text = str(exc).lower()
        if "429" in err_text or "rate limit" in err_text or "quota" in err_text or "resource_exhausted" in err_text:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="AI service rate limit exceeded. Please wait a moment and try again.",
            ) from exc
        if "api key" in err_text or "permission" in err_text or "unauthorized" in err_text:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AI service authentication failed. Please check the backend GEMINI_API_KEY.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI service is temporarily unavailable. Please try again shortly.",
        ) from exc

    reply_text = (getattr(response, "text", None) or "").strip()
    if not reply_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI service returned an empty response. Please rephrase and try again.",
        )

    return ChatResponse(reply=reply_text, model=model_name)

import os
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase_user_client
from app.schemas.coding import CodeRunRequest, SubmissionCreate

router = APIRouter(prefix="/coding", tags=["coding"])

PROBLEMS: list[dict[str, Any]] = [
    {
        "id": "sum-two-numbers",
        "title": "Sum of Two Numbers",
        "difficulty": "beginner",
        "topic": "Basics",
        "description": "Read two integers from input and print their sum.",
        "sample_input": "4 7",
        "expected_output": "11",
        "starter_code": {
            "python": "a, b = map(int, input().split())\nprint(a + b)\n",
            "java": "import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    System.out.println(sc.nextInt() + sc.nextInt());\n  }\n}\n",
            "c": "#include <stdio.h>\nint main() {\n  int a, b;\n  scanf(\"%d %d\", &a, &b);\n  printf(\"%d\\n\", a + b);\n  return 0;\n}\n",
            "cpp": "#include <iostream>\nusing namespace std;\nint main() {\n  int a, b;\n  cin >> a >> b;\n  cout << (a + b) << endl;\n  return 0;\n}\n",
        },
    },
    {
        "id": "reverse-string",
        "title": "Reverse a String",
        "difficulty": "beginner",
        "topic": "Strings",
        "description": "Given a single line string, output the string in reverse order.",
        "sample_input": "hello",
        "expected_output": "olleh",
        "starter_code": {
            "python": "s = input().strip()\nprint(s[::-1])\n",
            "java": "import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    System.out.println(new StringBuilder(sc.nextLine()).reverse().toString());\n  }\n}\n",
            "c": "#include <stdio.h>\n#include <string.h>\nint main() {\n  char s[1000];\n  scanf(\"%999s\", s);\n  for (int i = (int)strlen(s) - 1; i >= 0; i--) putchar(s[i]);\n  putchar('\\n');\n  return 0;\n}\n",
            "cpp": "#include <iostream>\n#include <algorithm>\nusing namespace std;\nint main() {\n  string s;\n  cin >> s;\n  reverse(s.begin(), s.end());\n  cout << s << endl;\n  return 0;\n}\n",
        },
    },
    {
        "id": "find-max-array",
        "title": "Maximum Element in Array",
        "difficulty": "intermediate",
        "topic": "Arrays",
        "description": "Given n space-separated integers, find and print the maximum value.",
        "sample_input": "3 9 2 15 6",
        "expected_output": "15",
        "starter_code": {
            "python": "nums = list(map(int, input().split()))\nprint(max(nums))\n",
            "java": "import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int mx = Integer.MIN_VALUE;\n    while (sc.hasNextInt()) mx = Math.max(mx, sc.nextInt());\n    System.out.println(mx);\n  }\n}\n",
            "c": "#include <stdio.h>\nint main() {\n  int x, mx = -2147483648;\n  while (scanf(\"%d\", &x) == 1) if (x > mx) mx = x;\n  printf(\"%d\\n\", mx);\n  return 0;\n}\n",
            "cpp": "#include <iostream>\n#include <climits>\nusing namespace std;\nint main() {\n  int x, mx = INT_MIN;\n  while (cin >> x) mx = max(mx, x);\n  cout << mx << endl;\n  return 0;\n}\n",
        },
    },
    {
        "id": "fibonacci-n",
        "title": "Nth Fibonacci Number",
        "difficulty": "advanced",
        "topic": "Functions",
        "description": "Given integer n (0 <= n <= 40), print the nth Fibonacci number (F(0)=0, F(1)=1).",
        "sample_input": "7",
        "expected_output": "13",
        "starter_code": {
            "python": "n = int(input())\na, b = 0, 1\nfor _ in range(n):\n    a, b = b, a + b\nprint(a)\n",
            "java": "import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    int n = sc.nextInt(), a = 0, b = 1;\n    for (int i = 0; i < n; i++) { int t = a + b; a = b; b = t; }\n    System.out.println(a);\n  }\n}\n",
            "c": "#include <stdio.h>\nint main() {\n  int n, a = 0, b = 1;\n  scanf(\"%d\", &n);\n  for (int i = 0; i < n; i++) { int t = a + b; a = b; b = t; }\n  printf(\"%d\\n\", a);\n  return 0;\n}\n",
            "cpp": "#include <iostream>\nusing namespace std;\nint main() {\n  int n, a = 0, b = 1;\n  cin >> n;\n  for (int i = 0; i < n; i++) { int t = a + b; a = b; b = t; }\n  cout << a << endl;\n  return 0;\n}\n",
        },
    },
]


@router.get("/problems")
def list_problems(
    difficulty: str | None = Query(default=None),
    topic: str | None = Query(default=None),
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    items = PROBLEMS
    if difficulty and difficulty != "all":
        items = [p for p in items if p["difficulty"] == difficulty]
    if topic and topic != "All":
        items = [p for p in items if p["topic"] == topic]
    return items


@router.post("/run")
def run_code_sandbox(
    payload: CodeRunRequest,
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Forward code execution to an external isolated sandbox API (never executes locally)."""
    sandbox_url = os.getenv(
        "CODE_EXECUTION_API_URL", "https://wandbox.org/api/compile.json"
    ).strip()
    if not sandbox_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="External isolated code execution sandbox (CODE_EXECUTION_API_URL) is not configured. Student code is never executed directly on the FastAPI server.",
        )

    problem = next((p for p in PROBLEMS if p["id"] == payload.problem_id), None)
    if not problem:
        raise HTTPException(status_code=404, detail="Problem not found.")

    try:
        if "wandbox.org" in sandbox_url:
            wandbox_compilers = {
                "python": "cpython-3.12.7",
                "java": "openjdk-jdk-22+36",
                "c": "gcc-head-c",
                "cpp": "gcc-head",
            }
            resp = httpx.post(
                sandbox_url,
                json={
                    "compiler": wandbox_compilers.get(payload.language, "cpython-3.12.7"),
                    "code": payload.code,
                    "stdin": problem["sample_input"],
                },
                timeout=20.0,
            )
            resp.raise_for_status()
            data = resp.json()
            actual = str(data.get("program_output") or "").strip()
            stderr = str(data.get("program_error") or data.get("compiler_error") or "").strip()
        else:
            piston_lang = "c++" if payload.language == "cpp" else payload.language
            resp = httpx.post(
                sandbox_url,
                json={
                    "language": piston_lang,
                    "version": "*",
                    "files": [{"content": payload.code}],
                    "stdin": problem["sample_input"],
                    "run_timeout": 3000,
                    "run_memory_limit": 128000000,
                },
                timeout=15.0,
            )
            resp.raise_for_status()
            data = resp.json()
            run_info = data.get("run") or {}
            actual = str(run_info.get("stdout") or "").strip()
            stderr = str(run_info.get("stderr") or "").strip()

        expected = problem["expected_output"]
        passed = actual == expected and not stderr
        return {
            "status": "passed" if passed else ("error" if stderr else "failed"),
            "stdout": actual[:2000],
            "stderr": stderr[:2000],
            "expected_output": expected,
            "passed_tests": 1 if passed else 0,
            "total_tests": 1,
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Sandbox execution failed: {exc}",
        ) from exc


@router.get("/submissions")
def list_submissions(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    try:
        res = (
            client.table("coding_submissions")
            .select("*")
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .limit(30)
            .execute()
        )
        return res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to load submissions. Ensure migration 008_coding_lab.sql has been run in Supabase. ({exc})",
        ) from exc


@router.post("/submissions", status_code=status.HTTP_201_CREATED)
def save_submission(
    payload: SubmissionCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {**payload.model_dump(), "user_id": current_user.id}
    res = client.table("coding_submissions").insert(row).execute()
    return (res.data or [row])[0]

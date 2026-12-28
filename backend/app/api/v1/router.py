from fastapi import APIRouter

from app.api.v1 import (
    ai,
    auth,
    coding,
    community,
    courses,
    dashboard,
    documents,
    notifications,
    placement,
    planner,
    profiles,
    study,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(profiles.router)
api_router.include_router(dashboard.router)
api_router.include_router(ai.router)
api_router.include_router(documents.router)
api_router.include_router(study.router)
api_router.include_router(planner.router)
api_router.include_router(community.router)
api_router.include_router(notifications.router)
api_router.include_router(courses.router)
api_router.include_router(coding.router)
api_router.include_router(placement.router)

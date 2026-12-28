from pydantic import BaseModel


class NotificationUpdate(BaseModel):
    is_read: bool = True


class UserPreferencesUpdate(BaseModel):
    notify_assignments: bool | None = None
    notify_exams: bool | None = None
    notify_study: bool | None = None
    notify_community: bool | None = None
    show_community_on_dashboard: bool | None = None
    show_upcoming_on_dashboard: bool | None = None

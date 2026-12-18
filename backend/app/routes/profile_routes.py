from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import (
    PasswordChange,
    ProfileUpdate,
    SettingsOut,
    SettingsUpdate,
    UserOut,
)

router = APIRouter(tags=["Profile & Settings"])


@router.put("/api/profile", response_model=UserOut)
def update_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_update_profile(db, current_user, payload)


@router.post("/api/profile/change-password")
def change_password(
    payload: PasswordChange,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_change_password(db, current_user, payload)


@router.get("/api/settings", response_model=SettingsOut)
def get_settings(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_get_settings(db, current_user)


@router.put("/api/settings", response_model=SettingsOut)
def update_settings(
    payload: SettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_update_settings(db, current_user, payload)

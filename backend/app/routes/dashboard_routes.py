from typing import Literal
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard(
    period: Literal["daily", "weekly", "monthly"] = Query(default="daily"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_get_dashboard(db, current_user, period)

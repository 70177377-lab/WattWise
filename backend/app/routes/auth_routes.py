from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import TokenResponse, UserLogin, UserOut, UserRegister

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    return app_controller.handle_register(db, payload)


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    return app_controller.handle_login(db, payload)


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user

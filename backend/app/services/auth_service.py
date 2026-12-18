from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.middleware.auth import create_access_token, hash_password, verify_password
from app.models.entities import User
from app.models.schemas import PasswordChange, ProfileUpdate, UserLogin, UserRegister
from app.services.seed_service import (
    create_notification,
    get_or_create_settings,
    log_activity,
    seed_starter_recommendations,
)


def register_user(db: Session, payload: UserRegister) -> dict:
    """Register a new user account with securely hashed password and default settings."""
    normalized_email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        hashed_password=hash_password(payload.password),
        household_size=payload.household_size,
        home_size_sqft=payload.home_size_sqft,
        location=payload.location.strip(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    user_settings = get_or_create_settings(db, user.id)
    seed_starter_recommendations(db, user.id, currency=user_settings.currency, rate=user_settings.electricity_rate)
    create_notification(
        db,
        user.id,
        "Welcome to WattWise!",
        "Log your first electricity reading or add your household appliances to unlock personalized AI insights.",
        "success",
    )
    log_activity(db, user.id, "Account created", f"Registered {user.email}", "auth")

    token = create_access_token(user.id, user.email)
    return {"access_token": token, "token_type": "bearer", "user": user}


def login_user(db: Session, payload: UserLogin) -> dict:
    """Authenticate user credentials and issue a JWT token."""
    normalized_email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    get_or_create_settings(db, user.id)
    log_activity(db, user.id, "Signed in", "Authenticated via email/password", "auth")
    token = create_access_token(user.id, user.email)
    return {"access_token": token, "token_type": "bearer", "user": user}


def update_user_profile(db: Session, user: User, payload: ProfileUpdate) -> User:
    """Update authenticated user's profile attributes."""
    user.full_name = payload.full_name.strip()
    user.household_size = payload.household_size
    user.home_size_sqft = payload.home_size_sqft
    user.location = payload.location.strip()
    db.commit()
    db.refresh(user)
    log_activity(db, user.id, "Updated profile", f"Household size: {user.household_size}", "profile")
    return user


def change_user_password(db: Session, user: User, payload: PasswordChange) -> dict:
    """Change user password after verifying current password."""
    if not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    log_activity(db, user.id, "Changed password", "Password updated securely", "security")
    return {"message": "Password updated successfully."}

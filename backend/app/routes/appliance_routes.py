from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import ApplianceCreate, ApplianceOut, ApplianceUpdate

router = APIRouter(prefix="/api/appliances", tags=["Appliances"])


@router.get("")
def list_appliances(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_list_appliances(db, current_user)


@router.post("", response_model=ApplianceOut, status_code=status.HTTP_201_CREATED)
def create_appliance(
    payload: ApplianceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_create_appliance(db, current_user, payload)


@router.put("/{appliance_id}", response_model=ApplianceOut)
def update_appliance(
    appliance_id: int,
    payload: ApplianceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_update_appliance(db, current_user, appliance_id, payload)


@router.delete("/{appliance_id}")
def delete_appliance(
    appliance_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_delete_appliance(db, current_user, appliance_id)

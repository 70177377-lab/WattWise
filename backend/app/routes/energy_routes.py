from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import EnergyConsumptionCreate, EnergyConsumptionOut

router = APIRouter(prefix="/api/energy", tags=["Energy & Analytics"])


@router.get("/consumption")
def list_consumption(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_list_consumption(db, current_user)


@router.post("/consumption", response_model=EnergyConsumptionOut, status_code=status.HTTP_201_CREATED)
def add_consumption(
    payload: EnergyConsumptionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_add_consumption(db, current_user, payload)


@router.delete("/consumption/{record_id}")
def delete_consumption(
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_delete_consumption(db, current_user, record_id)


@router.get("/analytics")
def get_analytics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_get_analytics(db, current_user)


@router.post("/demo/load")
def load_demo(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_load_demo_data(db, current_user)


@router.delete("/demo/clear")
def clear_demo(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_clear_demo_data(db, current_user)

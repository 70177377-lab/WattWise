from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import app_controller
from app.middleware.auth import get_current_user
from app.models.database import get_db
from app.models.entities import User
from app.models.schemas import BillCalculateRequest, BillCalculationOut

router = APIRouter(prefix="/api/bill", tags=["Bill Calculator"])


@router.post("/calculate", response_model=BillCalculationOut)
def calculate_bill(
    payload: BillCalculateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return app_controller.handle_calculate_bill(db, current_user, payload)


@router.get("/history", response_model=list[BillCalculationOut])
def bill_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return app_controller.handle_bill_history(db, current_user)

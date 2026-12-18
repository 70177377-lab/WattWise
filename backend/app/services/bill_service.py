from sqlalchemy.orm import Session
from app.models.entities import BillCalculation
from app.models.schemas import BillCalculateRequest
from app.services.seed_service import log_activity


def calculate_bill(db: Session, user_id: int, payload: BillCalculateRequest) -> dict:
    """Calculate estimated electricity bill using configurable rates and taxes."""
    energy_cost = round(payload.units_kwh * payload.rate, 2)
    subtotal = energy_cost + payload.additional_charges
    tax_amount = round(subtotal * (payload.tax_percentage / 100.0), 2)
    total_estimated_bill = round(subtotal + tax_amount, 2)
    effective_rate = round(total_estimated_bill / payload.units_kwh, 4) if payload.units_kwh > 0 else 0.0

    saved_record = None
    if payload.save_history:
        saved_record = BillCalculation(
            user_id=user_id,
            units_kwh=payload.units_kwh,
            rate=payload.rate,
            additional_charges=payload.additional_charges,
            tax_percentage=payload.tax_percentage,
            energy_cost=energy_cost,
            tax_amount=tax_amount,
            total_estimated_bill=total_estimated_bill,
            label=payload.label.strip() or "Monthly Estimate",
        )
        db.add(saved_record)
        db.commit()
        db.refresh(saved_record)
        log_activity(
            db,
            user_id,
            "Calculated electricity bill estimate",
            f"{payload.units_kwh} kWh → {total_estimated_bill}",
            "billing",
        )

    return {
        "id": saved_record.id if saved_record else None,
        "units_kwh": payload.units_kwh,
        "rate": payload.rate,
        "additional_charges": payload.additional_charges,
        "tax_percentage": payload.tax_percentage,
        "energy_cost": energy_cost,
        "tax_amount": tax_amount,
        "total_estimated_bill": total_estimated_bill,
        "effective_rate_per_kwh": effective_rate,
        "label": payload.label.strip() or "Monthly Estimate",
        "disclaimer": "Estimate only — based on user-provided rates and usage, not an official utility bill.",
        "created_at": saved_record.created_at if saved_record else None,
    }


def list_bill_history(db: Session, user_id: int, limit: int = 15) -> list[BillCalculation]:
    """Return recent saved bill estimate calculations for the user."""
    return (
        db.query(BillCalculation)
        .filter(BillCalculation.user_id == user_id)
        .order_by(BillCalculation.created_at.desc())
        .limit(limit)
        .all()
    )

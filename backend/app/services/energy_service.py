from datetime import date, timedelta
import math
from typing import Literal
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.entities import (
    ActivityLog,
    Appliance,
    EnergyConsumption,
    Recommendation,
    UserSettings,
)
from app.models.schemas import EnergyConsumptionCreate
from app.services.appliance_service import serialize_appliance
from app.services.seed_service import (
    create_notification,
    generate_demo_consumption_series,
    get_or_create_settings,
    log_activity,
)


def _get_effective_records(db: Session, user_id: int) -> tuple[list[dict], bool]:
    """
    Return user's consumption records ordered chronologically.
    If user has no real records and no stored demo records, returns computed demo baseline
    with using_demo_data=True so it is clearly labeled in the UI.
    """
    rows = (
        db.query(EnergyConsumption)
        .filter(EnergyConsumption.user_id == user_id)
        .order_by(EnergyConsumption.date.asc(), EnergyConsumption.id.asc())
        .all()
    )

    real_rows = [r for r in rows if not r.is_demo]
    if real_rows:
        return [
            {
                "id": r.id,
                "date": r.date,
                "kwh_consumed": r.kwh_consumed,
                "peak_kwh": r.peak_kwh,
                "off_peak_kwh": r.off_peak_kwh,
                "source": r.source,
                "notes": r.notes,
                "is_demo": False,
                "created_at": r.created_at,
            }
            for r in real_rows
        ], False

    if rows:
        return [
            {
                "id": r.id,
                "date": r.date,
                "kwh_consumed": r.kwh_consumed,
                "peak_kwh": r.peak_kwh,
                "off_peak_kwh": r.off_peak_kwh,
                "source": r.source,
                "notes": r.notes,
                "is_demo": True,
                "created_at": r.created_at,
            }
            for r in rows
        ], True

    # Fallback ephemeral demo baseline for brand-new users with 0 readings
    demo = generate_demo_consumption_series(30)
    for idx, item in enumerate(demo):
        item["id"] = -(idx + 1)
        item["created_at"] = None
    return demo, True


def list_consumption(db: Session, user_id: int) -> dict:
    """Return all saved consumption entries for the user."""
    records, using_demo = _get_effective_records(db, user_id)
    # Return newest first for table display
    return {
        "items": list(reversed(records)),
        "using_demo_data": using_demo,
    }


def add_consumption(db: Session, user_id: int, payload: EnergyConsumptionCreate) -> EnergyConsumption:
    """Create a real electricity consumption reading and check for usage spike notifications."""
    user_settings = get_or_create_settings(db, user_id)

    peak = payload.peak_kwh if payload.peak_kwh is not None else round(payload.kwh_consumed * 0.4, 2)
    off_peak = (
        payload.off_peak_kwh
        if payload.off_peak_kwh is not None
        else round(max(0.0, payload.kwh_consumed - peak), 2)
    )

    entry = EnergyConsumption(
        user_id=user_id,
        date=payload.date,
        kwh_consumed=round(payload.kwh_consumed, 2),
        peak_kwh=round(peak, 2),
        off_peak_kwh=round(off_peak, 2),
        source=payload.source.strip() or "Manual Entry",
        notes=payload.notes.strip(),
        is_demo=False,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)

    log_activity(
        db,
        user_id,
        "Logged electricity reading",
        f"{entry.kwh_consumed} kWh on {entry.date.isoformat()}",
        "energy",
    )

    daily_limit = user_settings.monthly_kwh_limit / 30.0
    if user_settings.high_usage_alerts and entry.kwh_consumed > daily_limit * 1.25:
        create_notification(
            db,
            user_id,
            "High Daily Consumption Alert",
            f"Your reading of {entry.kwh_consumed} kWh on {entry.date.isoformat()} exceeded your daily target ({daily_limit:.1f} kWh/day) by more than 25%.",
            "warning",
        )

    return entry


def delete_consumption(db: Session, user_id: int, record_id: int) -> dict:
    """Delete a consumption entry owned by the user."""
    entry = (
        db.query(EnergyConsumption)
        .filter(EnergyConsumption.id == record_id, EnergyConsumption.user_id == user_id)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consumption record not found.")

    db.delete(entry)
    db.commit()
    log_activity(db, user_id, "Deleted consumption record", f"Removed {entry.kwh_consumed} kWh ({entry.date})", "energy")
    return {"message": "Consumption record deleted."}


def load_demo_dataset(db: Session, user_id: int) -> dict:
    """Explicitly populate sample demo records if user wants to explore with saved sample data."""
    existing_demo = (
        db.query(EnergyConsumption)
        .filter(EnergyConsumption.user_id == user_id, EnergyConsumption.is_demo.is_(True))
        .count()
    )
    if existing_demo == 0:
        for row in generate_demo_consumption_series(30):
            db.add(EnergyConsumption(user_id=user_id, **row))
        db.commit()
        log_activity(db, user_id, "Loaded demo dataset", "Added 30 days of clearly tagged demo readings", "system")
    return {"message": "Demo dataset ready."}


def _estimate_bill(kwh: float, user_settings: UserSettings) -> float:
    energy_cost = kwh * user_settings.electricity_rate
    subtotal = energy_cost + (user_settings.fixed_charge if kwh > 0 else 0.0)
    tax = subtotal * (user_settings.tax_percentage / 100.0)
    return round(subtotal + tax, 2)


def _build_chart_series(records: list[dict], period: Literal["daily", "weekly", "monthly"], rate: float) -> list[dict]:
    if not records:
        return []

    if period == "daily":
        recent = records[-14:]
        return [
            {
                "label": r["date"].strftime("%b %d"),
                "date": r["date"].isoformat(),
                "kwh": round(r["kwh_consumed"], 2),
                "peak_kwh": round(r["peak_kwh"], 2),
                "off_peak_kwh": round(r["off_peak_kwh"], 2),
                "cost": round(r["kwh_consumed"] * rate, 2),
            }
            for r in recent
        ]

    if period == "weekly":
        buckets: dict[str, dict] = {}
        for r in records:
            week_start = r["date"] - timedelta(days=r["date"].weekday())
            key = week_start.isoformat()
            if key not in buckets:
                buckets[key] = {
                    "label": f"Wk {week_start.strftime('%b %d')}",
                    "date": key,
                    "kwh": 0.0,
                    "peak_kwh": 0.0,
                    "off_peak_kwh": 0.0,
                }
            buckets[key]["kwh"] += r["kwh_consumed"]
            buckets[key]["peak_kwh"] += r["peak_kwh"]
            buckets[key]["off_peak_kwh"] += r["off_peak_kwh"]

        result = []
        for _, val in sorted(buckets.items()):
            val["kwh"] = round(val["kwh"], 2)
            val["peak_kwh"] = round(val["peak_kwh"], 2)
            val["off_peak_kwh"] = round(val["off_peak_kwh"], 2)
            val["cost"] = round(val["kwh"] * rate, 2)
            result.append(val)
        return result[-8:]

    # monthly
    buckets = {}
    for r in records:
        key = r["date"].strftime("%Y-%m")
        if key not in buckets:
            buckets[key] = {
                "label": r["date"].strftime("%b %Y"),
                "date": key,
                "kwh": 0.0,
                "peak_kwh": 0.0,
                "off_peak_kwh": 0.0,
            }
        buckets[key]["kwh"] += r["kwh_consumed"]
        buckets[key]["peak_kwh"] += r["peak_kwh"]
        buckets[key]["off_peak_kwh"] += r["off_peak_kwh"]

    result = []
    for _, val in sorted(buckets.items()):
        val["kwh"] = round(val["kwh"], 2)
        val["peak_kwh"] = round(val["peak_kwh"], 2)
        val["off_peak_kwh"] = round(val["off_peak_kwh"], 2)
        val["cost"] = round(val["kwh"] * rate, 2)
        result.append(val)
    return result[-6:]


def get_dashboard_data(db: Session, user_id: int, period: Literal["daily", "weekly", "monthly"] = "daily") -> dict:
    """Compute dashboard KPIs, filtered chart series, recent activity, and top recommendations."""
    user_settings = get_or_create_settings(db, user_id)
    records, using_demo = _get_effective_records(db, user_id)

    last_30 = records[-30:]
    total_kwh = round(sum(r["kwh_consumed"] for r in records), 2)
    monthly_kwh = round(sum(r["kwh_consumed"] for r in last_30), 2)

    # Normalize monthly projection if user has fewer than 30 real days logged
    days_count = len(last_30)
    daily_avg = round(monthly_kwh / days_count, 2) if days_count > 0 else 0.0
    latest_daily = round(last_30[-1]["kwh_consumed"], 2) if last_30 else 0.0
    projected_monthly_kwh = round(daily_avg * 30.0, 2) if days_count < 28 and not using_demo else monthly_kwh

    estimated_monthly_bill = _estimate_bill(projected_monthly_kwh, user_settings)

    # Saving percentage: compare latest half vs earlier half, or vs monthly limit
    saving_percentage = 0.0
    if len(last_30) >= 6:
        mid = len(last_30) // 2
        prev_avg = sum(r["kwh_consumed"] for r in last_30[:mid]) / mid
        curr_avg = sum(r["kwh_consumed"] for r in last_30[mid:]) / (len(last_30) - mid)
        if prev_avg > 0:
            saving_percentage = round(((prev_avg - curr_avg) / prev_avg) * 100.0, 1)
    elif user_settings.monthly_kwh_limit > 0 and projected_monthly_kwh > 0:
        saving_percentage = round(
            ((user_settings.monthly_kwh_limit - projected_monthly_kwh) / user_settings.monthly_kwh_limit) * 100.0,
            1,
        )

    # Transparent AI Energy Efficiency Score (0-100)
    applied_recs = (
        db.query(Recommendation)
        .filter(Recommendation.user_id == user_id, Recommendation.status == "applied")
        .count()
    )
    total_peak = sum(r["peak_kwh"] for r in last_30)
    peak_ratio = (total_peak / monthly_kwh) if monthly_kwh > 0 else 0.42
    budget_ratio = (projected_monthly_kwh / user_settings.monthly_kwh_limit) if user_settings.monthly_kwh_limit > 0 else 1.0

    score = 78.0
    if budget_ratio <= 0.85:
        score += 12.0
    elif budget_ratio <= 1.0:
        score += 5.0
    else:
        score -= min(28.0, (budget_ratio - 1.0) * 40.0)

    if peak_ratio < 0.35:
        score += 6.0
    elif peak_ratio > 0.50:
        score -= 8.0

    score += min(10.0, applied_recs * 3.0)
    efficiency_score = int(max(15, min(99, round(score))))

    chart_data = _build_chart_series(records, period, user_settings.electricity_rate)

    recent_activities = (
        db.query(ActivityLog)
        .filter(ActivityLog.user_id == user_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(8)
        .all()
    )

    recommendations = (
        db.query(Recommendation)
        .filter(Recommendation.user_id == user_id, Recommendation.status != "dismissed")
        .order_by(Recommendation.estimated_kwh_savings.desc())
        .limit(4)
        .all()
    )

    return {
        "using_demo_data": using_demo,
        "currency": user_settings.currency,
        "kpis": {
            "total_consumption_kwh": total_kwh,
            "estimated_monthly_bill": estimated_monthly_bill,
            "daily_usage_kwh": latest_daily,
            "daily_average_kwh": daily_avg,
            "monthly_usage_kwh": projected_monthly_kwh,
            "monthly_limit_kwh": user_settings.monthly_kwh_limit,
            "saving_percentage": saving_percentage,
            "ai_efficiency_score": efficiency_score,
            "days_recorded": len(records),
        },
        "chart": {
            "period": period,
            "series": chart_data,
        },
        "recent_activity": [
            {
                "id": a.id,
                "action": a.action,
                "details": a.details,
                "category": a.category,
                "created_at": a.created_at,
            }
            for a in recent_activities
        ],
        "recommendations": [
            {
                "id": r.id,
                "title": r.title,
                "description": r.description,
                "category": r.category,
                "estimated_kwh_savings": r.estimated_kwh_savings,
                "estimated_cost_savings": r.estimated_cost_savings,
                "priority": r.priority,
                "status": r.status,
                "source": r.source,
            }
            for r in recommendations
        ],
    }


def get_energy_analytics(db: Session, user_id: int) -> dict:
    """Compute historical trends, statistical anomaly alerts, linear prediction, and appliance efficiency insights."""
    user_settings = get_or_create_settings(db, user_id)
    records, using_demo = _get_effective_records(db, user_id)

    values = [r["kwh_consumed"] for r in records]
    n = len(values)
    mean_kwh = round(sum(values) / n, 2) if n > 0 else 0.0

    variance = sum((v - mean_kwh) ** 2 for v in values) / n if n > 1 else 0.0
    std_dev = round(math.sqrt(variance), 2)

    # Anomaly detection: readings exceeding mean + 1.35 * std_dev (or > 1.25x daily budget)
    daily_target = user_settings.monthly_kwh_limit / 30.0
    spike_threshold = max(mean_kwh + 1.35 * std_dev, daily_target * 1.2) if n > 2 else daily_target * 1.2
    alerts = []
    for r in reversed(records):
        if r["kwh_consumed"] > spike_threshold:
            pct_above = round(((r["kwh_consumed"] - mean_kwh) / mean_kwh) * 100, 1) if mean_kwh > 0 else 0.0
            alerts.append({
                "date": r["date"].isoformat(),
                "kwh_consumed": r["kwh_consumed"],
                "baseline_avg": mean_kwh,
                "percent_above_avg": pct_above,
                "severity": "high" if pct_above >= 25 else "medium",
                "message": f"Usage spiked to {r['kwh_consumed']} kWh ({pct_above}% above your {mean_kwh} kWh daily average).",
                "is_demo": r["is_demo"],
            })

    # Statistical linear regression trend for next-month prediction
    trend_slope = 0.0
    if n >= 4:
        x_mean = (n - 1) / 2.0
        num = sum((i - x_mean) * (values[i] - mean_kwh) for i in range(n))
        den = sum((i - x_mean) ** 2 for i in range(n))
        trend_slope = num / den if den > 0 else 0.0

    projected_daily = max(1.0, mean_kwh + trend_slope * (n / 2.0 + 15))
    # Dampen extreme slope on small sample sizes
    if n < 10:
        projected_daily = mean_kwh
    predicted_monthly_kwh = round(projected_daily * 30.0, 2)
    predicted_monthly_bill = _estimate_bill(predicted_monthly_kwh, user_settings)

    trend_direction = "decreasing" if trend_slope < -0.05 else ("increasing" if trend_slope > 0.05 else "stable")

    # Peak vs off-peak breakdown
    total_peak = round(sum(r["peak_kwh"] for r in records), 2)
    total_off_peak = round(sum(r["off_peak_kwh"] for r in records), 2)

    # Appliance efficiency insights
    appliances = db.query(Appliance).filter(Appliance.user_id == user_id, Appliance.is_active.is_(True)).all()
    serialized_apps = [serialize_appliance(a, user_settings.electricity_rate) for a in appliances]
    serialized_apps.sort(key=lambda x: x["monthly_kwh"], reverse=True)
    total_app_kwh = sum(a["monthly_kwh"] for a in serialized_apps)

    appliance_insights = []
    for app in serialized_apps[:5]:
        share = round((app["monthly_kwh"] / total_app_kwh) * 100, 1) if total_app_kwh > 0 else 0.0
        efficiency_rating = "High Load" if share >= 30 else ("Moderate Load" if share >= 15 else "Efficient Share")
        appliance_insights.append({
            "id": app["id"],
            "name": app["name"],
            "category": app["category"],
            "monthly_kwh": app["monthly_kwh"],
            "estimated_monthly_cost": app["estimated_monthly_cost"],
            "share_percentage": share,
            "efficiency_rating": efficiency_rating,
            "is_demo": app["is_demo"],
        })

    recommendations = (
        db.query(Recommendation)
        .filter(Recommendation.user_id == user_id, Recommendation.status != "dismissed")
        .order_by(Recommendation.estimated_kwh_savings.desc())
        .all()
    )

    return {
        "using_demo_data": using_demo,
        "data_points_count": n,
        "currency": user_settings.currency,
        "summary": {
            "average_daily_kwh": mean_kwh,
            "std_dev_kwh": std_dev,
            "min_daily_kwh": min(values) if values else 0.0,
            "max_daily_kwh": max(values) if values else 0.0,
            "total_peak_kwh": total_peak,
            "total_off_peak_kwh": total_off_peak,
            "trend_direction": trend_direction,
            "daily_slope_kwh": round(trend_slope, 3),
        },
        "prediction": {
            "predicted_monthly_kwh": predicted_monthly_kwh,
            "predicted_monthly_bill": predicted_monthly_bill,
            "methodology": (
                "Statistical forecast computed from demo 30-day baseline (Demo Data)."
                if using_demo
                else f"Statistical forecast computed from your {n} logged consumption record(s)."
            ),
            "confidence": "Demo Baseline" if using_demo else ("High" if n >= 14 else ("Moderate" if n >= 5 else "Early Estimate")),
        },
        "trend_series": [
            {
                "date": r["date"].isoformat(),
                "label": r["date"].strftime("%b %d"),
                "kwh": r["kwh_consumed"],
                "peak_kwh": r["peak_kwh"],
                "off_peak_kwh": r["off_peak_kwh"],
                "baseline": mean_kwh,
                "is_demo": r["is_demo"],
            }
            for r in records[-30:]
        ],
        "unusual_usage_alerts": alerts[:6],
        "appliance_insights": appliance_insights,
        "recommendations": [
            {
                "id": rec.id,
                "title": rec.title,
                "description": rec.description,
                "category": rec.category,
                "estimated_kwh_savings": rec.estimated_kwh_savings,
                "estimated_cost_savings": rec.estimated_cost_savings,
                "priority": rec.priority,
                "status": rec.status,
                "source": rec.source,
            }
            for rec in recommendations
        ],
    }

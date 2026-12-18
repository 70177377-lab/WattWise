from datetime import date, timedelta
import math
from sqlalchemy.orm import Session
from app.middleware.auth import hash_password
from app.models.entities import (
    ActivityLog,
    Appliance,
    ApplianceUsageHistory,
    EnergyConsumption,
    Notification,
    Recommendation,
    User,
    UserSettings,
)


def log_activity(db: Session, user_id: int, action: str, details: str = "", category: str = "system"):
    """Record a user or system activity entry."""
    entry = ActivityLog(user_id=user_id, action=action, details=details, category=category)
    db.add(entry)
    db.commit()


def create_notification(db: Session, user_id: int, title: str, message: str, notif_type: str = "info"):
    """Create a persistent notification for the user."""
    notif = Notification(user_id=user_id, title=title, message=message, type=notif_type)
    db.add(notif)
    db.commit()
    return notif


def get_or_create_settings(db: Session, user_id: int) -> UserSettings:
    """Ensure a UserSettings record exists for the user."""
    user_settings = db.query(UserSettings).filter(UserSettings.user_id == user_id).first()
    if not user_settings:
        user_settings = UserSettings(user_id=user_id)
        db.add(user_settings)
        db.commit()
        db.refresh(user_settings)
    return user_settings


def seed_starter_recommendations(db: Session, user_id: int, currency: str = "$", rate: float = 0.16):
    """Provide initial rule-based recommendations for a new user."""
    existing = db.query(Recommendation).filter(Recommendation.user_id == user_id).count()
    if existing > 0:
        return

    starter = [
        {
            "title": "Shift High-Load Appliances to Off-Peak Hours",
            "description": "Running washing machines, dishwashers, and water pumps after 9 PM reduces peak grid strain and lowers time-of-use electricity charges.",
            "category": "Behavioral",
            "estimated_kwh_savings": 28.0,
            "priority": "high",
        },
        {
            "title": "Optimize Air Conditioner Setpoint to 24°C (75°F)",
            "description": "Raising your AC thermostat by just 1–2°C and pairing it with ceiling fans can reduce cooling energy consumption by 10–15%.",
            "category": "HVAC",
            "estimated_kwh_savings": 45.0,
            "priority": "high",
        },
        {
            "title": "Eliminate Standby Phantom Loads with Smart Strips",
            "description": "Televisions, consoles, and chargers draw standby power 24/7. Cutting phantom loads saves roughly 5–8% on residential bills.",
            "category": "Standby",
            "estimated_kwh_savings": 18.0,
            "priority": "medium",
        },
        {
            "title": "Replace Remaining Halogen/CFL Bulbs with LEDs",
            "description": "LED lighting uses up to 80% less energy than incandescent and 30% less than CFL bulbs while generating minimal heat.",
            "category": "Lighting",
            "estimated_kwh_savings": 14.0,
            "priority": "low",
        },
    ]

    for item in starter:
        rec = Recommendation(
            user_id=user_id,
            title=item["title"],
            description=item["description"],
            category=item["category"],
            estimated_kwh_savings=item["estimated_kwh_savings"],
            estimated_cost_savings=round(item["estimated_kwh_savings"] * rate, 2),
            priority=item["priority"],
            status="pending",
            source="WattWise Rules",
        )
        db.add(rec)
    db.commit()


def generate_demo_consumption_series(days: int = 30) -> list[dict]:
    """Generate deterministic realistic 30-day demo consumption telemetry (clearly tagged as demo)."""
    today = date.today()
    series = []
    for i in range(days - 1, -1, -1):
        d = today - timedelta(days=i)
        # Deterministic realistic curve with weekend bumps and mild downward efficiency trend
        weekend_boost = 2.4 if d.weekday() >= 5 else 0.0
        wave = 2.1 * math.sin(i * 0.45) + 1.2 * math.cos(i * 0.9)
        trend = -0.06 * (days - 1 - i)
        total = round(max(11.5, 19.8 + weekend_boost + wave + trend), 2)
        peak = round(total * 0.42, 2)
        off_peak = round(total - peak, 2)
        series.append({
            "date": d,
            "kwh_consumed": total,
            "peak_kwh": peak,
            "off_peak_kwh": off_peak,
            "source": "Demo Baseline",
            "notes": "Sample household telemetry (Demo Data)",
            "is_demo": True,
        })
    return series


def _seed_demo_appliance_history(db: Session, demo_user_id: int):
    """Ensure demo appliances have clearly labeled historical snapshots for Health Advisor comparison."""
    existing_hist = (
        db.query(ApplianceUsageHistory)
        .filter(ApplianceUsageHistory.user_id == demo_user_id)
        .count()
    )
    if existing_hist > 0:
        return

    demo_apps = db.query(Appliance).filter(Appliance.user_id == demo_user_id).all()
    today = date.today()
    for app in demo_apps:
        base_kwh = round((app.wattage * app.quantity * app.daily_hours) / 1000.0, 3)
        for day_offset, mult in [(21, 0.82), (14, 0.86), (7, 0.90), (2, 0.95)]:
            # Make AC show a noticeable upward drift so Appliance Health Advisor demonstrates realistic detection
            factor = mult if "AC" not in app.name else (0.74 + 0.04 * ((21 - day_offset) // 7))
            hist_hours = round(min(24.0, app.daily_hours * factor), 2)
            hist_kwh = round((app.wattage * app.quantity * hist_hours) / 1000.0, 3)
            db.add(
                ApplianceUsageHistory(
                    user_id=demo_user_id,
                    appliance_id=app.id,
                    recorded_date=today - timedelta(days=day_offset),
                    wattage=app.wattage,
                    quantity=app.quantity,
                    daily_hours=hist_hours,
                    daily_kwh=hist_kwh if base_kwh > 0 else 0.0,
                    notes="Demo appliance historical snapshot",
                    is_demo=True,
                )
            )
    db.commit()


def seed_demo_user_if_needed(db: Session):
    """Create a rich, clearly labeled demo account (demo@wattwise.ai / Demo@1234) on startup if missing."""
    demo_email = "demo@wattwise.ai"
    existing = db.query(User).filter(User.email == demo_email).first()
    if existing:
        _seed_demo_appliance_history(db, existing.id)
        return

    demo_user = User(
        full_name="Alex Mercer (Demo)",
        email=demo_email,
        hashed_password=hash_password("Demo@1234"),
        household_size=4,
        home_size_sqft=1850,
        location="Austin, TX",
    )
    db.add(demo_user)
    db.commit()
    db.refresh(demo_user)

    user_settings = UserSettings(
        user_id=demo_user.id,
        theme="dark",
        currency="$",
        electricity_rate=0.16,
        fixed_charge=12.0,
        tax_percentage=8.0,
        monthly_kwh_limit=650.0,
        high_usage_alerts=True,
        weekly_digest=True,
    )
    db.add(user_settings)
    db.commit()

    for row in generate_demo_consumption_series(30):
        db.add(EnergyConsumption(user_id=demo_user.id, **row))

    demo_appliances = [
        ("Living Room Split AC", "Air Conditioner", 1500, 1, 6.5),
        ("Kitchen Inverter Fridge", "Refrigerator", 180, 1, 24.0),
        ("Ceiling Fans", "Fan", 70, 3, 10.0),
        ("OLED Smart TV", "Television", 140, 1, 4.5),
        ("Front-Load Washer", "Washing Machine", 500, 1, 1.2),
        ("LED Home Lighting", "Lights", 12, 14, 5.5),
        ("Garden Water Pump", "Water Pump", 750, 1, 0.8),
    ]
    for name, cat, watt, qty, hrs in demo_appliances:
        db.add(
            Appliance(
                user_id=demo_user.id,
                name=name,
                category=cat,
                wattage=watt,
                quantity=qty,
                daily_hours=hrs,
                is_active=True,
                is_demo=True,
            )
        )

    db.add(
        Notification(
            user_id=demo_user.id,
            title="Welcome to WattWise Demo Mode",
            message="You are exploring the WattWise demo account. Sample 30-day consumption and appliance profiles are loaded and clearly marked as Demo Data.",
            type="info",
            is_read=False,
        )
    )
    db.add(
        Notification(
            user_id=demo_user.id,
            title="Peak Cooling Load Detected",
            message="Air Conditioning accounts for over 45% of your estimated appliance load. Consider raising your setpoint by 1–2°C.",
            type="warning",
            is_read=False,
        )
    )
    db.add(
        ActivityLog(
            user_id=demo_user.id,
            action="Demo workspace initialized",
            details="Loaded 30-day sample energy baseline and 7 appliance profiles",
            category="system",
        )
    )
    db.commit()
    _seed_demo_appliance_history(db, demo_user.id)
    seed_starter_recommendations(db, demo_user.id, currency="$", rate=0.16)

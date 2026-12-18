import json
from fastapi import HTTPException, status
from openai import APIConnectionError, AuthenticationError, OpenAI, RateLimitError
from sqlalchemy.orm import Session

from app.models.entities import AIChatMessage, Appliance, Recommendation, User
from app.models.schemas import AIChatMessageOut
from app.services.appliance_service import serialize_appliance
from app.services.energy_service import _get_effective_records
from app.services.seed_service import get_or_create_settings, log_activity
from app.utils.config import settings


def _build_user_energy_context(db: Session, user: User) -> str:
    """Build a concise, accurate summary of the user's WattWise data for the AI assistant."""
    user_settings = get_or_create_settings(db, user.id)
    records, using_demo = _get_effective_records(db, user.id)
    appliances = db.query(Appliance).filter(Appliance.user_id == user.id, Appliance.is_active.is_(True)).all()
    serialized_apps = [serialize_appliance(a, user_settings.electricity_rate) for a in appliances]
    serialized_apps.sort(key=lambda x: x["monthly_kwh"], reverse=True)

    recent_30 = records[-30:]
    total_30 = round(sum(r["kwh_consumed"] for r in recent_30), 2)
    avg_daily = round(total_30 / len(recent_30), 2) if recent_30 else 0.0

    app_lines = [
        f"- {a['name']} ({a['category']}): {a['wattage']}W x {a['quantity']}, {a['daily_hours']}h/day => {a['monthly_kwh']} kWh/mo (~{user_settings.currency}{a['estimated_monthly_cost']})"
        for a in serialized_apps[:8]
    ]
    app_summary = "\n".join(app_lines) if app_lines else "No appliances added yet."

    data_label = "DEMO DATA (sample baseline)" if using_demo else "ACTUAL USER LOGGED DATA"

    return (
        f"User Profile: {user.full_name}, Household size: {user.household_size}, "
        f"Home area: {user.home_size_sqft} sq ft, Location: {user.location or 'Not specified'}.\n"
        f"Tariff Settings: {user_settings.currency}{user_settings.electricity_rate}/kWh, "
        f"Fixed fee: {user_settings.currency}{user_settings.fixed_charge}/mo, "
        f"Tax: {user_settings.tax_percentage}%, Monthly target limit: {user_settings.monthly_kwh_limit} kWh.\n"
        f"Consumption Data Source: {data_label} ({len(recent_30)} days in window).\n"
        f"Recent Window Total: {total_30} kWh | Daily Average: {avg_daily} kWh/day.\n"
        f"Active Appliances:\n{app_summary}"
    )


def _get_openai_client() -> OpenAI:
    if not settings.is_openai_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "OpenAI API key is not configured on the backend. "
                "Add a valid OPENAI_API_KEY in backend/.env and restart the backend server."
            ),
        )
    return OpenAI(api_key=settings.OPENAI_API_KEY)


def chat_with_assistant(db: Session, user: User, user_message: str) -> dict:
    """Send user question + energy context to OpenAI and persist conversation."""
    client = _get_openai_client()

    context_block = _build_user_energy_context(db, user)
    history_rows = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.user_id == user.id)
        .order_by(AIChatMessage.created_at.desc())
        .limit(10)
        .all()
    )
    history_rows.reverse()

    system_prompt = (
        "You are WattWise AI, a senior residential energy efficiency advisor and smart electricity analyst. "
        "Your mission is to analyze the user's electricity consumption, explain usage patterns clearly, "
        "identify high-consuming appliances, and provide practical, personalized recommendations to lower electricity bills. "
        "Be accurate, transparent, and concise. Use bullet points and clear numbers when helpful. "
        "If the user's consumption source is marked DEMO DATA, clearly mention that the figures are sample baseline data "
        "and encourage them to log their own readings. Never fabricate sensor telemetry.\n\n"
        f"--- USER ENERGY CONTEXT ---\n{context_block}"
    )

    messages = [{"role": "system", "content": system_prompt}]
    for row in history_rows:
        messages.append({"role": row.role, "content": row.content})
    messages.append({"role": "user", "content": user_message})

    try:
        completion = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=messages,
            temperature=0.4,
            max_tokens=700,
        )
        assistant_reply = completion.choices[0].message.content or "I could not generate a response. Please try again."
    except AuthenticationError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="OpenAI authentication failed. Please verify OPENAI_API_KEY in backend/.env.",
        )
    except RateLimitError:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="OpenAI rate limit or quota exceeded. Please try again shortly or check your OpenAI billing.",
        )
    except APIConnectionError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to reach OpenAI servers. Please check your internet connection.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"AI service error: {str(exc)}",
        )

    user_msg_row = AIChatMessage(user_id=user.id, role="user", content=user_message)
    assistant_msg_row = AIChatMessage(user_id=user.id, role="assistant", content=assistant_reply)
    db.add(user_msg_row)
    db.add(assistant_msg_row)
    db.commit()
    db.refresh(user_msg_row)
    db.refresh(assistant_msg_row)

    log_activity(db, user.id, "Consulted AI Energy Assistant", user_message[:80], "ai")

    return {
        "user_message": AIChatMessageOut.model_validate(user_msg_row).model_dump(),
        "assistant_message": AIChatMessageOut.model_validate(assistant_msg_row).model_dump(),
        "model": settings.OPENAI_MODEL,
    }


def get_chat_history(db: Session, user_id: int) -> dict:
    """Return persisted AI conversation history and configuration status (never exposing the key)."""
    messages = (
        db.query(AIChatMessage)
        .filter(AIChatMessage.user_id == user_id)
        .order_by(AIChatMessage.created_at.asc())
        .limit(50)
        .all()
    )
    return {
        "openai_configured": settings.is_openai_configured,
        "model": settings.OPENAI_MODEL,
        "messages": [AIChatMessageOut.model_validate(m).model_dump() for m in messages],
    }


def clear_chat_history(db: Session, user_id: int) -> dict:
    """Clear the user's AI chat history."""
    db.query(AIChatMessage).filter(AIChatMessage.user_id == user_id).delete()
    db.commit()
    return {"message": "Conversation history cleared."}


def generate_ai_recommendations(db: Session, user: User) -> list[Recommendation]:
    """Generate personalized saving recommendations using OpenAI based on user's actual data."""
    client = _get_openai_client()
    user_settings = get_or_create_settings(db, user.id)
    context_block = _build_user_energy_context(db, user)

    prompt = (
        "Based on the user's WattWise energy context below, generate exactly 3 personalized, actionable "
        "electricity-saving recommendations. Return ONLY valid JSON as a list of objects with keys: "
        "title (string), description (string), category (one of: HVAC, Lighting, Appliances, Standby, Behavioral), "
        "estimated_kwh_savings (number, monthly kWh), priority (one of: high, medium, low).\n\n"
        f"{context_block}"
    )

    try:
        completion = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": "You return strictly valid JSON arrays without markdown code fences."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.4,
            max_tokens=600,
        )
        raw = (completion.choices[0].message.content or "[]").strip()
        if raw.startswith("```"):
            raw = raw.strip("`").lstrip("json").strip()
        items = json.loads(raw)
        if not isinstance(items, list):
            raise ValueError("Invalid JSON format from AI")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Could not generate AI recommendations: {str(exc)}",
        )

    created = []
    for item in items[:3]:
        kwh_save = float(item.get("estimated_kwh_savings", 15.0))
        rec = Recommendation(
            user_id=user.id,
            title=str(item.get("title", "Optimize Appliance Schedule"))[:180],
            description=str(item.get("description", "Reduce peak usage where possible.")),
            category=str(item.get("category", "General"))[:60],
            estimated_kwh_savings=round(max(1.0, kwh_save), 1),
            estimated_cost_savings=round(max(1.0, kwh_save) * user_settings.electricity_rate, 2),
            priority=str(item.get("priority", "medium")).lower() if str(item.get("priority", "")).lower() in {"high", "medium", "low"} else "medium",
            status="pending",
            source="OpenAI Assistant",
        )
        db.add(rec)
        created.append(rec)

    db.commit()
    for r in created:
        db.refresh(r)

    log_activity(db, user.id, "Generated AI saving recommendations", f"Created {len(created)} personalized tips", "ai")
    return created

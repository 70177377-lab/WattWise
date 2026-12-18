from collections import defaultdict
import json
import time
from typing import Any, Optional
from fastapi import HTTPException, status
from openai import APIConnectionError, AuthenticationError, OpenAI, RateLimitError
from sqlalchemy.orm import Session

from app.models.entities import EnergyConsumption, UserSettings
from app.services.energy_service import _get_effective_records
from app.utils.config import settings

# Simple per-user sliding-window rate limiter for AI endpoints
_AI_RATE_BUCKETS: dict[int, list[float]] = defaultdict(list)
AI_RATE_LIMIT_MAX = 20
AI_RATE_LIMIT_WINDOW_SEC = 60.0


def enforce_ai_rate_limit(user_id: int) -> None:
    """Enforce per-user request rate limiting on AI endpoints."""
    now = time.monotonic()
    bucket = [t for t in _AI_RATE_BUCKETS[user_id] if now - t < AI_RATE_LIMIT_WINDOW_SEC]
    if len(bucket) >= AI_RATE_LIMIT_MAX:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="AI request rate limit reached. Please wait a minute before trying again.",
        )
    bucket.append(now)
    _AI_RATE_BUCKETS[user_id] = bucket


def get_real_and_effective_records(db: Session, user_id: int) -> tuple[list[dict], list[dict], bool]:
    """Return (real_records_only, effective_records, using_demo_data)."""
    real_rows = (
        db.query(EnergyConsumption)
        .filter(EnergyConsumption.user_id == user_id, EnergyConsumption.is_demo.is_(False))
        .order_by(EnergyConsumption.date.asc(), EnergyConsumption.id.asc())
        .all()
    )
    real_records = [
        {
            "id": r.id,
            "date": r.date,
            "kwh_consumed": r.kwh_consumed,
            "peak_kwh": r.peak_kwh,
            "off_peak_kwh": r.off_peak_kwh,
            "source": r.source,
            "notes": r.notes,
            "is_demo": False,
        }
        for r in real_rows
    ]
    effective, using_demo = _get_effective_records(db, user_id)
    return real_records, effective, using_demo


def parse_tariff_slabs(user_settings: UserSettings, override_slabs: Optional[list[dict]] = None) -> list[dict]:
    """Return validated tariff slabs from override or user settings JSON."""
    if override_slabs:
        return override_slabs
    raw = (user_settings.tariff_slabs_json or "").strip()
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [s for s in parsed if isinstance(s, dict) and "rate" in s]
    except Exception:
        return []
    return []


def calculate_bill_with_tariff(
    kwh: float,
    user_settings: UserSettings,
    override_slabs: Optional[list[dict]] = None,
) -> dict:
    """
    Calculate estimated electricity bill using existing flat rate or optional tiered slabs,
    fixed charge, and tax percentage.
    """
    units = max(0.0, float(kwh))
    slabs = parse_tariff_slabs(user_settings, override_slabs)

    energy_cost = 0.0
    tariff_mode = "flat_rate"

    if slabs:
        tariff_mode = "tiered_slabs"
        remaining = units
        prev_cap = 0.0
        sorted_slabs = sorted(
            slabs,
            key=lambda s: float("inf") if s.get("up_to_kwh") is None else float(s["up_to_kwh"]),
        )
        for slab in sorted_slabs:
            if remaining <= 0:
                break
            cap = slab.get("up_to_kwh")
            rate = float(slab["rate"])
            if cap is None:
                energy_cost += remaining * rate
                remaining = 0.0
            else:
                band = max(0.0, float(cap) - prev_cap)
                used_in_band = min(remaining, band)
                energy_cost += used_in_band * rate
                remaining -= used_in_band
                prev_cap = float(cap)
        if remaining > 0:
            energy_cost += remaining * user_settings.electricity_rate
    else:
        energy_cost = units * user_settings.electricity_rate

    energy_cost = round(energy_cost, 2)
    fixed = round(user_settings.fixed_charge if units > 0 else 0.0, 2)
    subtotal = energy_cost + fixed
    tax_amount = round(subtotal * (user_settings.tax_percentage / 100.0), 2)
    total = round(subtotal + tax_amount, 2)

    return {
        "units_kwh": round(units, 2),
        "energy_cost": energy_cost,
        "fixed_charge": fixed,
        "tax_amount": tax_amount,
        "total_bill": total,
        "tariff_mode": tariff_mode,
    }


def safe_openai_text(
    system_prompt: str,
    user_prompt: str,
    fallback_text: str,
    max_tokens: int = 350,
    temperature: float = 0.3,
) -> tuple[str, str]:
    """
    Call OpenAI safely with strict timeout and graceful fallback.
    Returns (text, source_label) where source_label is 'openai' or 'deterministic_fallback'.
    """
    if not settings.is_openai_configured:
        return fallback_text, "deterministic_fallback"

    try:
        client = OpenAI(api_key=settings.OPENAI_API_KEY, timeout=15.0)
        completion = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )
        content = (completion.choices[0].message.content or "").strip()
        if content:
            return content, "openai"
    except (AuthenticationError, RateLimitError, APIConnectionError, Exception):
        pass

    return fallback_text, "deterministic_fallback"


def safe_openai_chat_messages(
    messages: list[dict[str, Any]],
    fallback_text: str,
    max_tokens: int = 650,
    temperature: float = 0.4,
) -> tuple[str, str, Optional[str]]:
    """
    Execute multi-turn OpenAI chat with strict timeout and graceful error reporting.
    Returns (reply_text, source_label, error_note).
    """
    if not settings.is_openai_configured:
        return (
            fallback_text,
            "deterministic_fallback",
            "OpenAI API key is not configured in backend/.env; showing verified dashboard summary fallback.",
        )

    try:
        client = OpenAI(api_key=settings.OPENAI_API_KEY, timeout=15.0)
        completion = client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        content = (completion.choices[0].message.content or "").strip()
        if content:
            return content, "openai", None
        return fallback_text, "deterministic_fallback", "Empty AI response; fallback returned."
    except AuthenticationError:
        return (
            fallback_text,
            "deterministic_fallback",
            "OpenAI authentication failed. Check OPENAI_API_KEY in backend/.env.",
        )
    except RateLimitError:
        return (
            fallback_text,
            "deterministic_fallback",
            "OpenAI rate limit or quota exceeded. Showing deterministic dashboard analysis.",
        )
    except APIConnectionError:
        return (
            fallback_text,
            "deterministic_fallback",
            "Unable to reach OpenAI servers. Showing deterministic dashboard analysis.",
        )
    except Exception as exc:
        return (
            fallback_text,
            "deterministic_fallback",
            f"OpenAI service unavailable ({type(exc).__name__}). Showing deterministic analysis.",
        )

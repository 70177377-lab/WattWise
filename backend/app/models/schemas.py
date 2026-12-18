from datetime import date, datetime
from typing import List, Optional, Literal
from pydantic import BaseModel, EmailStr, Field, field_validator


# --- Auth & Profile ---
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    household_size: int = Field(default=3, ge=1, le=20)
    home_size_sqft: int = Field(default=1400, ge=100, le=50000)
    location: str = Field(default="", max_length=120)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    household_size: int
    home_size_sqft: int
    location: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    household_size: int = Field(..., ge=1, le=20)
    home_size_sqft: int = Field(..., ge=100, le=50000)
    location: str = Field(default="", max_length=120)


class PasswordChange(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


# --- User Settings ---
class TariffSlab(BaseModel):
    up_to_kwh: Optional[float] = Field(default=None, gt=0, le=100000)
    rate: float = Field(..., gt=0, le=1000)


class SettingsUpdate(BaseModel):
    theme: Optional[Literal["dark", "light"]] = None
    currency: Optional[str] = Field(default=None, min_length=1, max_length=10)
    electricity_rate: Optional[float] = Field(default=None, gt=0, le=100)
    fixed_charge: Optional[float] = Field(default=None, ge=0, le=10000)
    tax_percentage: Optional[float] = Field(default=None, ge=0, le=100)
    monthly_kwh_limit: Optional[float] = Field(default=None, gt=0, le=100000)
    high_usage_alerts: Optional[bool] = None
    weekly_digest: Optional[bool] = None
    tariff_slabs_json: Optional[str] = Field(default=None, max_length=4000)


class SettingsOut(BaseModel):
    theme: str
    currency: str
    electricity_rate: float
    fixed_charge: float
    tax_percentage: float
    monthly_kwh_limit: float
    high_usage_alerts: bool
    weekly_digest: bool
    tariff_slabs_json: str = ""
    updated_at: datetime

    model_config = {"from_attributes": True}


# --- Energy Consumption ---
class EnergyConsumptionCreate(BaseModel):
    date: date
    kwh_consumed: float = Field(..., gt=0, le=10000)
    peak_kwh: Optional[float] = Field(default=None, ge=0, le=10000)
    off_peak_kwh: Optional[float] = Field(default=None, ge=0, le=10000)
    source: str = Field(default="Manual Entry", max_length=60)
    notes: str = Field(default="", max_length=255)


class EnergyConsumptionOut(BaseModel):
    id: int
    date: date
    kwh_consumed: float
    peak_kwh: float
    off_peak_kwh: float
    source: str
    notes: str
    is_demo: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Appliances ---
class ApplianceCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    category: str = Field(..., min_length=1, max_length=80)
    wattage: float = Field(..., gt=0, le=100000)
    quantity: int = Field(default=1, ge=1, le=500)
    daily_hours: float = Field(..., ge=0, le=24)
    is_active: bool = True


class ApplianceUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    category: Optional[str] = Field(default=None, min_length=1, max_length=80)
    wattage: Optional[float] = Field(default=None, gt=0, le=100000)
    quantity: Optional[int] = Field(default=None, ge=1, le=500)
    daily_hours: Optional[float] = Field(default=None, ge=0, le=24)
    is_active: Optional[bool] = None


class ApplianceOut(BaseModel):
    id: int
    name: str
    category: str
    wattage: float
    quantity: int
    daily_hours: float
    is_active: bool
    is_demo: bool
    daily_kwh: float
    monthly_kwh: float
    estimated_monthly_cost: float
    created_at: datetime


# --- Bill Calculator ---
class BillCalculateRequest(BaseModel):
    units_kwh: float = Field(..., ge=0, le=1000000)
    rate: float = Field(..., gt=0, le=1000)
    additional_charges: float = Field(default=0.0, ge=0, le=100000)
    tax_percentage: float = Field(default=0.0, ge=0, le=100)
    label: str = Field(default="Monthly Estimate", max_length=120)
    save_history: bool = True


class BillCalculationOut(BaseModel):
    id: Optional[int] = None
    units_kwh: float
    rate: float
    additional_charges: float
    tax_percentage: float
    energy_cost: float
    tax_amount: float
    total_estimated_bill: float
    effective_rate_per_kwh: float
    label: str
    disclaimer: str = "Estimate only — based on user-provided rates and usage, not an official utility bill."
    created_at: Optional[datetime] = None


# --- Recommendations ---
class RecommendationStatusUpdate(BaseModel):
    status: Literal["pending", "applied", "dismissed"]


class RecommendationOut(BaseModel):
    id: int
    title: str
    description: str
    category: str
    estimated_kwh_savings: float
    estimated_cost_savings: float
    priority: str
    status: str
    source: str
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Notifications ---
class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# --- AI Chat ---
class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)

    @field_validator("message")
    @classmethod
    def strip_non_empty(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty")
        return cleaned


class AIChatMessageOut(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


# --- 5 AI Intelligence Features ---
class BillSimulatorApplianceAdjustment(BaseModel):
    appliance_id: int
    daily_hours: float = Field(..., ge=0, le=24)
    quantity: int = Field(default=1, ge=0, le=500)


class BillSimulatorRequest(BaseModel):
    appliance_adjustments: List[BillSimulatorApplianceAdjustment] = Field(default_factory=list, max_length=50)
    extra_reduction_pct: float = Field(default=0.0, ge=-50, le=80)
    tariff_slabs: Optional[List[TariffSlab]] = Field(default=None, max_length=10)


class ApplianceSnapshotCreate(BaseModel):
    daily_hours: float = Field(..., ge=0, le=24)
    wattage: Optional[float] = Field(default=None, gt=0, le=100000)
    quantity: Optional[int] = Field(default=None, ge=1, le=500)
    notes: str = Field(default="", max_length=255)


class EnergyCoachRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    language: Literal["auto", "en", "ur", "roman_ur"] = "auto"

    @field_validator("message")
    @classmethod
    def strip_coach_msg(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty")
        return cleaned

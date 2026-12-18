from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from app.models.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    household_size = Column(Integer, default=3, nullable=False)
    home_size_sqft = Column(Integer, default=1400, nullable=False)
    location = Column(String(120), default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    settings = relationship("UserSettings", back_populates="user", uselist=False, cascade="all, delete-orphan")
    consumptions = relationship("EnergyConsumption", back_populates="user", cascade="all, delete-orphan")
    appliances = relationship("Appliance", back_populates="user", cascade="all, delete-orphan")
    bill_calculations = relationship("BillCalculation", back_populates="user", cascade="all, delete-orphan")
    recommendations = relationship("Recommendation", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    chat_messages = relationship("AIChatMessage", back_populates="user", cascade="all, delete-orphan")
    activities = relationship("ActivityLog", back_populates="user", cascade="all, delete-orphan")
    saving_plans = relationship("SmartSavingPlan", back_populates="user", cascade="all, delete-orphan")
    appliance_histories = relationship("ApplianceUsageHistory", back_populates="user", cascade="all, delete-orphan")


class UserSettings(Base):
    __tablename__ = "user_settings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    theme = Column(String(20), default="dark", nullable=False)
    currency = Column(String(10), default="$", nullable=False)
    electricity_rate = Column(Float, default=0.16, nullable=False)
    fixed_charge = Column(Float, default=12.0, nullable=False)
    tax_percentage = Column(Float, default=8.0, nullable=False)
    monthly_kwh_limit = Column(Float, default=650.0, nullable=False)
    high_usage_alerts = Column(Boolean, default=True, nullable=False)
    weekly_digest = Column(Boolean, default=True, nullable=False)
    tariff_slabs_json = Column(Text, default="", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", back_populates="settings")


class EnergyConsumption(Base):
    __tablename__ = "energy_consumptions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    date = Column(Date, index=True, nullable=False)
    kwh_consumed = Column(Float, nullable=False)
    peak_kwh = Column(Float, default=0.0, nullable=False)
    off_peak_kwh = Column(Float, default=0.0, nullable=False)
    source = Column(String(60), default="Manual Entry", nullable=False)
    notes = Column(String(255), default="", nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="consumptions")


class Appliance(Base):
    __tablename__ = "appliances"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    name = Column(String(120), nullable=False)
    category = Column(String(80), nullable=False)
    wattage = Column(Float, nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    daily_hours = Column(Float, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", back_populates="appliances")
    usage_history = relationship("ApplianceUsageHistory", back_populates="appliance", cascade="all, delete-orphan")


class BillCalculation(Base):
    __tablename__ = "bill_calculations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    units_kwh = Column(Float, nullable=False)
    rate = Column(Float, nullable=False)
    additional_charges = Column(Float, default=0.0, nullable=False)
    tax_percentage = Column(Float, default=0.0, nullable=False)
    energy_cost = Column(Float, nullable=False)
    tax_amount = Column(Float, nullable=False)
    total_estimated_bill = Column(Float, nullable=False)
    label = Column(String(120), default="Monthly Estimate", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="bill_calculations")


class Recommendation(Base):
    __tablename__ = "recommendations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title = Column(String(180), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(60), default="General", nullable=False)
    estimated_kwh_savings = Column(Float, default=0.0, nullable=False)
    estimated_cost_savings = Column(Float, default=0.0, nullable=False)
    priority = Column(String(20), default="medium", nullable=False)
    status = Column(String(20), default="pending", nullable=False)
    source = Column(String(40), default="system", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="recommendations")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(30), default="info", nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="notifications")


class AIChatMessage(Base):
    __tablename__ = "ai_chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="chat_messages")


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    action = Column(String(160), nullable=False)
    details = Column(String(255), default="", nullable=False)
    category = Column(String(40), default="system", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="activities")


class SmartSavingPlan(Base):
    __tablename__ = "smart_saving_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title = Column(String(180), nullable=False)
    summary = Column(Text, default="", nullable=False)
    baseline_daily_kwh = Column(Float, nullable=False)
    target_reduction_pct = Column(Float, nullable=False)
    target_weekly_kwh_savings = Column(Float, nullable=False)
    estimated_weekly_cost_savings = Column(Float, nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="saving_plans")
    tasks = relationship("SavingPlanTask", back_populates="plan", cascade="all, delete-orphan", order_by="SavingPlanTask.day_number")


class SavingPlanTask(Base):
    __tablename__ = "saving_plan_tasks"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("smart_saving_plans.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    day_number = Column(Integer, nullable=False)
    day_label = Column(String(40), nullable=False)
    title = Column(String(180), nullable=False)
    action_detail = Column(Text, nullable=False)
    focus_category = Column(String(60), default="General", nullable=False)
    estimated_kwh_savings = Column(Float, default=0.0, nullable=False)
    estimated_cost_savings = Column(Float, default=0.0, nullable=False)
    is_completed = Column(Boolean, default=False, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    plan = relationship("SmartSavingPlan", back_populates="tasks")


class ApplianceUsageHistory(Base):
    __tablename__ = "appliance_usage_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    appliance_id = Column(Integer, ForeignKey("appliances.id", ondelete="CASCADE"), index=True, nullable=False)
    recorded_date = Column(Date, index=True, nullable=False)
    wattage = Column(Float, nullable=False)
    quantity = Column(Integer, default=1, nullable=False)
    daily_hours = Column(Float, nullable=False)
    daily_kwh = Column(Float, nullable=False)
    notes = Column(String(255), default="", nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="appliance_histories")
    appliance = relationship("Appliance", back_populates="usage_history")

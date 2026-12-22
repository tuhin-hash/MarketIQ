"""Authentication and user settings schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserPreferences(BaseModel):
    theme: Literal["dark", "light"] = "dark"
    currency: Literal["USD", "INR", "EUR", "GBP"] = "USD"
    default_date_range: Literal["30d", "90d", "180d", "all"] = "90d"
    compact_tables: bool = False
    show_demo_banner: bool = True
    auto_refresh_minutes: int = Field(default=0, ge=0, le=60)


class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    job_title: str = Field(default="Marketing Analyst", max_length=120)
    company: str = Field(default="MarketIQ Workspace", max_length=120)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: str
    job_title: str
    company: str
    is_active: bool
    preferences: UserPreferences
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    job_title: str = Field(..., min_length=2, max_length=120)
    company: str = Field(..., min_length=2, max_length=120)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)

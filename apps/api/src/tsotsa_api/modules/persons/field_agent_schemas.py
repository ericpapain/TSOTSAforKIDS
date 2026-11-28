"""Schemas for field agent operations."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class ChildEnrollmentItem(BaseModel):
    first_name: str = Field(..., min_length=2, max_length=120)
    birth_date: date
    sex: Literal["M", "F"]
    weight_kg: float | None = Field(default=None, ge=0.3, le=60.0)
    height_cm: float | None = Field(default=None, ge=20.0, le=160.0)
    muac_mm: int | None = Field(default=None, ge=40, le=350)
    edema: bool = False

    @field_validator("birth_date", mode="before")
    @classmethod
    def parse_birth_date(cls, v: object) -> object:
        if isinstance(v, str):
            v_str = v.strip()
            match = re.match(r"^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$", v_str)
            if match:
                day, month, year = match.groups()
                return date(int(year), int(month), int(day))
        return v


class FamilyEnrollmentRequest(BaseModel):
    parent_first_name: str = Field(..., min_length=2, max_length=100)
    parent_last_name: str = Field(..., min_length=2, max_length=100)
    parent_email: EmailStr | None = None
    parent_phone: str = Field(..., min_length=6, max_length=30)
    parent_password: str = Field(default="Tsotsa2026!Famille", min_length=8, max_length=72)
    region_id: str | None = None
    locality: str | None = None
    children: list[ChildEnrollmentItem] = Field(..., min_length=1)

    @field_validator("parent_email", mode="before")
    @classmethod
    def clean_email(cls, v: object) -> object:
        if isinstance(v, str):
            cleaned = v.strip().lower()
            return cleaned if cleaned else None
        return v

    @field_validator("parent_phone", mode="before")
    @classmethod
    def clean_phone(cls, v: object) -> object:
        if isinstance(v, str):
            return re.sub(r"[\s\-\.\(\)]", "", v.strip())
        return v


class ChildUpdateRequest(BaseModel):
    first_name: str = Field(..., min_length=2, max_length=120)
    birth_date: date
    sex: Literal["M", "F"]


class EnrolledChildRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    pseudonym: str
    first_name: str
    birth_date: date
    sex: str
    status: str
    created_at: datetime
    parent_name: str | None = None
    parent_email: str | None = None
    parent_phone: str | None = None
    assigned_doctor_name: str | None = None


class TreeChildItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    pseudonym: str
    first_name: str
    birth_date: date
    sex: str
    status: str
    created_at: datetime
    assigned_doctor_name: str | None = None
    is_deletion_locked: bool = False


class FamilyTreeNode(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    parent_id: str
    parent_name: str
    parent_phone: str | None = None
    parent_email: str | None = None
    region_name: str | None = None
    locality: str | None = None
    created_at: datetime
    children: list[TreeChildItem] = []

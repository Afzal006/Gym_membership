"""Pydantic schemas for Public Website APIs and Owner-only CMS Management."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field

MediaFolder = Literal["gallery", "trainers", "facilities", "website"]


# ==============================================================================
# WEBSITE CONTENT & VERSIONS
# ==============================================================================


class WebsiteContentUpsertRequest(BaseModel):
    content_json: dict[str, Any]
    is_published: bool = False


class WebsiteContentOut(BaseModel):
    id: uuid.UUID
    section_key: str
    content_json: dict[str, Any]
    is_published: bool
    updated_by: Optional[uuid.UUID] = None
    updated_at: datetime


class WebsiteContentVersionOut(BaseModel):
    id: uuid.UUID
    website_content_id: uuid.UUID
    content_json: dict[str, Any]
    changed_by: Optional[uuid.UUID] = None
    created_at: datetime


# ==============================================================================
# MEMBERSHIP PLANS
# ==============================================================================


class MembershipPlanCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(..., min_length=2, max_length=120)
    description: Optional[str] = None
    price: Decimal = Field(..., ge=0)
    duration_months: int = Field(..., gt=0, le=60)
    includes_json: list[str] = Field(default_factory=list)
    is_active: bool = True


class MembershipPlanUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = None
    price: Optional[Decimal] = Field(default=None, ge=0)
    duration_months: Optional[int] = Field(default=None, gt=0, le=60)
    includes_json: Optional[list[str]] = None
    is_active: Optional[bool] = None


class MembershipPlanOut(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str] = None
    price: Decimal
    duration_months: int
    includes_json: list[Any]
    is_active: bool
    created_at: datetime
    updated_at: datetime


# ==============================================================================
# OFFERS
# ==============================================================================


class OfferCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(..., min_length=2, max_length=150)
    description: Optional[str] = None
    discount: str = Field(..., min_length=1, max_length=80)
    start_date: date
    end_date: date
    is_active: bool = True


class OfferUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: Optional[str] = Field(default=None, min_length=2, max_length=150)
    description: Optional[str] = None
    discount: Optional[str] = Field(default=None, min_length=1, max_length=80)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_active: Optional[bool] = None


class OfferOut(BaseModel):
    id: uuid.UUID
    title: str
    description: Optional[str] = None
    discount: str
    start_date: date
    end_date: date
    is_active: bool
    created_at: datetime


# ==============================================================================
# TRAINERS
# ==============================================================================


class TrainerCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(..., min_length=2, max_length=150)
    designation: str = Field(..., min_length=2, max_length=120)
    experience: Optional[str] = Field(default=None, max_length=100)
    bio: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool = True


class TrainerUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    designation: Optional[str] = Field(default=None, min_length=2, max_length=120)
    experience: Optional[str] = Field(default=None, max_length=100)
    bio: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None


class TrainerOut(BaseModel):
    id: uuid.UUID
    full_name: str
    designation: str
    experience: Optional[str] = None
    bio: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


# ==============================================================================
# FACILITIES
# ==============================================================================


class FacilityCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(..., min_length=2, max_length=150)
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool = True


class FacilityUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_active: Optional[bool] = None


class FacilityOut(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_active: bool
    created_at: datetime


# ==============================================================================
# GALLERY IMAGES
# ==============================================================================


class GalleryImageCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    image_url: str = Field(..., min_length=5)
    caption: Optional[str] = None
    category: Optional[str] = Field(default=None, max_length=80)
    display_order: int = 0
    is_active: bool = True


class GalleryImageUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    image_url: Optional[str] = Field(default=None, min_length=5)
    caption: Optional[str] = None
    category: Optional[str] = Field(default=None, max_length=80)
    display_order: Optional[int] = None
    is_active: Optional[bool] = None


class GalleryImageOut(BaseModel):
    id: uuid.UUID
    image_url: str
    caption: Optional[str] = None
    category: Optional[str] = None
    display_order: int
    is_active: bool
    created_at: datetime


# ==============================================================================
# FAQS
# ==============================================================================


class FAQCreateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    question: str = Field(..., min_length=3)
    answer: str = Field(..., min_length=2)
    language: str = Field(default="English", max_length=30)
    is_published: bool = True
    display_order: int = 0


class FAQUpdateRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    question: Optional[str] = Field(default=None, min_length=3)
    answer: Optional[str] = Field(default=None, min_length=2)
    language: Optional[str] = Field(default=None, max_length=30)
    is_published: Optional[bool] = None
    display_order: Optional[int] = None


class FAQOut(BaseModel):
    id: uuid.UUID
    question: str
    answer: str
    language: str
    is_published: bool
    display_order: int
    created_at: datetime
    updated_at: datetime


# ==============================================================================
# GYM SETTINGS
# ==============================================================================


class GymSettingUpsertRequest(BaseModel):
    setting_value: dict[str, Any]


class GymSettingOut(BaseModel):
    id: uuid.UUID
    setting_key: str
    setting_value: dict[str, Any]
    updated_at: datetime


# ==============================================================================
# MEDIA (SUPABASE STORAGE)
# ==============================================================================


class MediaUploadResponse(BaseModel):
    bucket: str
    path: str
    public_url: str
    content_type: str
    size_bytes: int


class MediaDeleteRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    path: str = Field(..., min_length=3, max_length=300)

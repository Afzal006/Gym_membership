"""Public Website Read APIs & Owner-Only CMS Management Endpoints.

SECURITY:
  - `/public/*` endpoints are read-only and return ONLY published/active content.
  - `/public/settings` returns ONLY an explicit allowlist of public keys.
  - `/owner/cms/*` endpoints strictly require `require_owner` (Staff -> 403, Visitor -> 401).
  - Every Owner CMS modification is recorded in `audit_logs`.
  - Every `website_content` update snapshots the prior content in `website_content_versions`.
"""

from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser, require_owner
from app.database.session import get_db
from app.models import (
    AuditLog,
    FAQ,
    Facility,
    GalleryImage,
    GymSetting,
    MembershipPlan,
    Offer,
    Trainer,
    WebsiteContent,
    WebsiteContentVersion,
)
from app.schemas.cms import (
    FAQCreateRequest,
    FAQOut,
    FAQUpdateRequest,
    FacilityCreateRequest,
    FacilityOut,
    FacilityUpdateRequest,
    GalleryImageCreateRequest,
    GalleryImageOut,
    GalleryImageUpdateRequest,
    GymSettingOut,
    GymSettingUpsertRequest,
    MediaDeleteRequest,
    MediaUploadResponse,
    MembershipPlanCreateRequest,
    MembershipPlanOut,
    MembershipPlanUpdateRequest,
    OfferCreateRequest,
    OfferOut,
    OfferUpdateRequest,
    TrainerCreateRequest,
    TrainerOut,
    TrainerUpdateRequest,
    WebsiteContentOut,
    WebsiteContentUpsertRequest,
    WebsiteContentVersionOut,
)
from app.services.storage_service import delete_cms_image, upload_cms_image

router = APIRouter(tags=["Website CMS"])

_PUBLIC_SETTING_KEYS = {
    "timings",
    "contact",
    "trial_policy",
    "social_links",
    "brand",
    "location",
}


def _audit(
    db: Session,
    owner: AuthenticatedUser,
    action: str,
    entity_type: str,
    entity_id: str,
    details: Optional[dict] = None,
) -> None:
    db.add(
        AuditLog(
            actor_profile_id=owner.profile.id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details or {},
        )
    )


# ==============================================================================
# PUBLIC READ-ONLY ENDPOINTS (Published / Active content ONLY)
# ==============================================================================


@router.get("/public/content", response_model=list[WebsiteContentOut])
def public_list_content(db: Session = Depends(get_db)):
    return db.scalars(
        select(WebsiteContent)
        .where(WebsiteContent.is_published.is_(True))
        .order_by(WebsiteContent.section_key.asc())
    ).all()


@router.get("/public/plans", response_model=list[MembershipPlanOut])
def public_list_plans(db: Session = Depends(get_db)):
    return db.scalars(
        select(MembershipPlan)
        .where(MembershipPlan.is_active.is_(True))
        .order_by(MembershipPlan.price.asc())
    ).all()


@router.get("/public/offers", response_model=list[OfferOut])
def public_list_offers(db: Session = Depends(get_db)):
    return db.scalars(
        select(Offer)
        .where(Offer.is_active.is_(True))
        .order_by(Offer.start_date.desc())
    ).all()


@router.get("/public/trainers", response_model=list[TrainerOut])
def public_list_trainers(db: Session = Depends(get_db)):
    return db.scalars(
        select(Trainer)
        .where(Trainer.is_active.is_(True))
        .order_by(Trainer.full_name.asc())
    ).all()


@router.get("/public/facilities", response_model=list[FacilityOut])
def public_list_facilities(db: Session = Depends(get_db)):
    return db.scalars(
        select(Facility)
        .where(Facility.is_active.is_(True))
        .order_by(Facility.name.asc())
    ).all()


@router.get("/public/gallery", response_model=list[GalleryImageOut])
def public_list_gallery(db: Session = Depends(get_db)):
    return db.scalars(
        select(GalleryImage)
        .where(GalleryImage.is_active.is_(True))
        .order_by(GalleryImage.display_order.asc(), GalleryImage.created_at.desc())
    ).all()


@router.get("/public/faqs", response_model=list[FAQOut])
def public_list_faqs(db: Session = Depends(get_db)):
    return db.scalars(
        select(FAQ)
        .where(FAQ.is_published.is_(True))
        .order_by(FAQ.display_order.asc(), FAQ.created_at.asc())
    ).all()


@router.get("/public/settings", response_model=list[GymSettingOut])
def public_list_settings(db: Session = Depends(get_db)):
    return db.scalars(
        select(GymSetting)
        .where(GymSetting.setting_key.in_(_PUBLIC_SETTING_KEYS))
        .order_by(GymSetting.setting_key.asc())
    ).all()


# ==============================================================================
# OWNER-ONLY: WEBSITE CONTENT & VERSIONS
# ==============================================================================


@router.get("/owner/cms/content", response_model=list[WebsiteContentOut])
def owner_list_content(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(select(WebsiteContent).order_by(WebsiteContent.section_key.asc())).all()


@router.put("/owner/cms/content/{section_key}", response_model=WebsiteContentOut)
def owner_upsert_content(
    section_key: str,
    payload: WebsiteContentUpsertRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    key = section_key.strip().lower()
    row = db.scalar(select(WebsiteContent).where(WebsiteContent.section_key == key))
    if row is None:
        row = WebsiteContent(
            section_key=key,
            content_json=payload.content_json,
            is_published=payload.is_published,
            updated_by=owner.profile.id,
        )
        db.add(row)
        db.flush()
        action = "CMS_CONTENT_CREATED"
    else:
        db.add(
            WebsiteContentVersion(
                website_content_id=row.id,
                content_json=row.content_json,
                changed_by=owner.profile.id,
            )
        )
        row.content_json = payload.content_json
        row.is_published = payload.is_published
        row.updated_by = owner.profile.id
        action = "CMS_CONTENT_UPDATED"

    _audit(db, owner, action, "website_content", str(row.id), {"section_key": key, "is_published": row.is_published})
    db.commit()
    db.refresh(row)
    return row


@router.get("/owner/cms/content/{section_key}/versions", response_model=list[WebsiteContentVersionOut])
def owner_list_content_versions(
    section_key: str,
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(
        select(WebsiteContent).where(WebsiteContent.section_key == section_key.strip().lower())
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Content section not found.")
    return db.scalars(
        select(WebsiteContentVersion)
        .where(WebsiteContentVersion.website_content_id == row.id)
        .order_by(WebsiteContentVersion.created_at.desc())
    ).all()


# ==============================================================================
# OWNER-ONLY: MEMBERSHIP PLANS
# ==============================================================================


@router.get("/owner/cms/plans", response_model=list[MembershipPlanOut])
def owner_list_plans(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(select(MembershipPlan).order_by(MembershipPlan.price.asc())).all()


@router.post("/owner/cms/plans", response_model=MembershipPlanOut, status_code=status.HTTP_201_CREATED)
def owner_create_plan(
    payload: MembershipPlanCreateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = MembershipPlan(**payload.model_dump())
    db.add(row)
    db.flush()
    _audit(db, owner, "CMS_PLAN_CREATED", "membership_plan", str(row.id), {"name": row.name})
    db.commit()
    db.refresh(row)
    return row


@router.patch("/owner/cms/plans/{plan_id}", response_model=MembershipPlanOut)
def owner_update_plan(
    plan_id: uuid.UUID,
    payload: MembershipPlanUpdateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(MembershipPlan).where(MembershipPlan.id == plan_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membership plan not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    _audit(db, owner, "CMS_PLAN_UPDATED", "membership_plan", str(row.id), {"name": row.name})
    db.commit()
    db.refresh(row)
    return row


@router.post("/owner/cms/plans/{plan_id}/deactivate", response_model=MembershipPlanOut)
def owner_deactivate_plan(
    plan_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(MembershipPlan).where(MembershipPlan.id == plan_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Membership plan not found.")
    row.is_active = False
    _audit(db, owner, "CMS_PLAN_DEACTIVATED", "membership_plan", str(row.id), {"name": row.name})
    db.commit()
    db.refresh(row)
    return row


# ==============================================================================
# OWNER-ONLY: OFFERS
# ==============================================================================


@router.get("/owner/cms/offers", response_model=list[OfferOut])
def owner_list_offers(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(select(Offer).order_by(Offer.start_date.desc())).all()


@router.post("/owner/cms/offers", response_model=OfferOut, status_code=status.HTTP_201_CREATED)
def owner_create_offer(
    payload: OfferCreateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="end_date cannot precede start_date.")
    row = Offer(**payload.model_dump())
    db.add(row)
    db.flush()
    _audit(db, owner, "CMS_OFFER_CREATED", "offer", str(row.id), {"title": row.title})
    db.commit()
    db.refresh(row)
    return row


@router.patch("/owner/cms/offers/{offer_id}", response_model=OfferOut)
def owner_update_offer(
    offer_id: uuid.UUID,
    payload: OfferUpdateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(Offer).where(Offer.id == offer_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Offer not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    if row.end_date < row.start_date:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="end_date cannot precede start_date.")
    _audit(db, owner, "CMS_OFFER_UPDATED", "offer", str(row.id), {"title": row.title})
    db.commit()
    db.refresh(row)
    return row


@router.post("/owner/cms/offers/{offer_id}/deactivate", response_model=OfferOut)
def owner_deactivate_offer(
    offer_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(Offer).where(Offer.id == offer_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Offer not found.")
    row.is_active = False
    _audit(db, owner, "CMS_OFFER_DEACTIVATED", "offer", str(row.id), {"title": row.title})
    db.commit()
    db.refresh(row)
    return row


# ==============================================================================
# OWNER-ONLY: TRAINERS
# ==============================================================================


@router.get("/owner/cms/trainers", response_model=list[TrainerOut])
def owner_list_trainers(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(select(Trainer).order_by(Trainer.full_name.asc())).all()


@router.post("/owner/cms/trainers", response_model=TrainerOut, status_code=status.HTTP_201_CREATED)
def owner_create_trainer(
    payload: TrainerCreateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = Trainer(**payload.model_dump())
    db.add(row)
    db.flush()
    _audit(db, owner, "CMS_TRAINER_CREATED", "trainer", str(row.id), {"full_name": row.full_name})
    db.commit()
    db.refresh(row)
    return row


@router.patch("/owner/cms/trainers/{trainer_id}", response_model=TrainerOut)
def owner_update_trainer(
    trainer_id: uuid.UUID,
    payload: TrainerUpdateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(Trainer).where(Trainer.id == trainer_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trainer not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    _audit(db, owner, "CMS_TRAINER_UPDATED", "trainer", str(row.id), {"full_name": row.full_name})
    db.commit()
    db.refresh(row)
    return row


@router.post("/owner/cms/trainers/{trainer_id}/deactivate", response_model=TrainerOut)
def owner_deactivate_trainer(
    trainer_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(Trainer).where(Trainer.id == trainer_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trainer not found.")
    row.is_active = False
    _audit(db, owner, "CMS_TRAINER_DEACTIVATED", "trainer", str(row.id), {"full_name": row.full_name})
    db.commit()
    db.refresh(row)
    return row


# ==============================================================================
# OWNER-ONLY: FACILITIES
# ==============================================================================


@router.get("/owner/cms/facilities", response_model=list[FacilityOut])
def owner_list_facilities(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(select(Facility).order_by(Facility.name.asc())).all()


@router.post("/owner/cms/facilities", response_model=FacilityOut, status_code=status.HTTP_201_CREATED)
def owner_create_facility(
    payload: FacilityCreateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = Facility(**payload.model_dump())
    db.add(row)
    db.flush()
    _audit(db, owner, "CMS_FACILITY_CREATED", "facility", str(row.id), {"name": row.name})
    db.commit()
    db.refresh(row)
    return row


@router.patch("/owner/cms/facilities/{facility_id}", response_model=FacilityOut)
def owner_update_facility(
    facility_id: uuid.UUID,
    payload: FacilityUpdateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(Facility).where(Facility.id == facility_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facility not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    _audit(db, owner, "CMS_FACILITY_UPDATED", "facility", str(row.id), {"name": row.name})
    db.commit()
    db.refresh(row)
    return row


@router.post("/owner/cms/facilities/{facility_id}/deactivate", response_model=FacilityOut)
def owner_deactivate_facility(
    facility_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(Facility).where(Facility.id == facility_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facility not found.")
    row.is_active = False
    _audit(db, owner, "CMS_FACILITY_DEACTIVATED", "facility", str(row.id), {"name": row.name})
    db.commit()
    db.refresh(row)
    return row


# ==============================================================================
# OWNER-ONLY: GALLERY IMAGES
# ==============================================================================


@router.get("/owner/cms/gallery", response_model=list[GalleryImageOut])
def owner_list_gallery(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(
        select(GalleryImage).order_by(GalleryImage.display_order.asc(), GalleryImage.created_at.desc())
    ).all()


@router.post("/owner/cms/gallery", response_model=GalleryImageOut, status_code=status.HTTP_201_CREATED)
def owner_create_gallery_image(
    payload: GalleryImageCreateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = GalleryImage(**payload.model_dump())
    db.add(row)
    db.flush()
    _audit(db, owner, "CMS_GALLERY_CREATED", "gallery_image", str(row.id), {"category": row.category})
    db.commit()
    db.refresh(row)
    return row


@router.patch("/owner/cms/gallery/{image_id}", response_model=GalleryImageOut)
def owner_update_gallery_image(
    image_id: uuid.UUID,
    payload: GalleryImageUpdateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(GalleryImage).where(GalleryImage.id == image_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gallery image not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    _audit(db, owner, "CMS_GALLERY_UPDATED", "gallery_image", str(row.id))
    db.commit()
    db.refresh(row)
    return row


@router.post("/owner/cms/gallery/{image_id}/deactivate", response_model=GalleryImageOut)
def owner_deactivate_gallery_image(
    image_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(GalleryImage).where(GalleryImage.id == image_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gallery image not found.")
    row.is_active = False
    _audit(db, owner, "CMS_GALLERY_DEACTIVATED", "gallery_image", str(row.id))
    db.commit()
    db.refresh(row)
    return row


# ==============================================================================
# OWNER-ONLY: FAQS
# ==============================================================================


@router.get("/owner/cms/faqs", response_model=list[FAQOut])
def owner_list_faqs(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(select(FAQ).order_by(FAQ.display_order.asc(), FAQ.created_at.asc())).all()


@router.post("/owner/cms/faqs", response_model=FAQOut, status_code=status.HTTP_201_CREATED)
def owner_create_faq(
    payload: FAQCreateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = FAQ(**payload.model_dump())
    db.add(row)
    db.flush()
    _audit(db, owner, "CMS_FAQ_CREATED", "faq", str(row.id), {"language": row.language})
    db.commit()
    db.refresh(row)
    return row


@router.patch("/owner/cms/faqs/{faq_id}", response_model=FAQOut)
def owner_update_faq(
    faq_id: uuid.UUID,
    payload: FAQUpdateRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(FAQ).where(FAQ.id == faq_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    _audit(db, owner, "CMS_FAQ_UPDATED", "faq", str(row.id), {"is_published": row.is_published})
    db.commit()
    db.refresh(row)
    return row


@router.post("/owner/cms/faqs/{faq_id}/unpublish", response_model=FAQOut)
def owner_unpublish_faq(
    faq_id: uuid.UUID,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(FAQ).where(FAQ.id == faq_id))
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found.")
    row.is_published = False
    _audit(db, owner, "CMS_FAQ_UNPUBLISHED", "faq", str(row.id))
    db.commit()
    db.refresh(row)
    return row


# ==============================================================================
# OWNER-ONLY: GYM SETTINGS
# ==============================================================================


@router.get("/owner/cms/settings", response_model=list[GymSettingOut])
def owner_list_settings(
    _owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    return db.scalars(select(GymSetting).order_by(GymSetting.setting_key.asc())).all()


@router.put("/owner/cms/settings/{setting_key}", response_model=GymSettingOut)
def owner_upsert_setting(
    setting_key: str,
    payload: GymSettingUpsertRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
):
    key = setting_key.strip().lower()
    row = db.scalar(select(GymSetting).where(GymSetting.setting_key == key))
    if row is None:
        row = GymSetting(setting_key=key, setting_value=payload.setting_value)
        db.add(row)
        db.flush()
        action = "CMS_SETTING_CREATED"
    else:
        row.setting_value = payload.setting_value
        action = "CMS_SETTING_UPDATED"

    _audit(db, owner, action, "gym_setting", str(row.id), {"setting_key": key})
    db.commit()
    db.refresh(row)
    return row


# ==============================================================================
# OWNER-ONLY: SUPABASE STORAGE MEDIA UPLOAD / DELETE
# ==============================================================================


@router.post(
    "/owner/cms/media/upload",
    response_model=MediaUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a validated JPG/PNG/WEBP image (max 5 MB) to Supabase Storage (Owner only)",
)
async def owner_upload_media(
    folder: str = Form("gallery"),
    file: UploadFile = File(...),
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> MediaUploadResponse:
    raw_bytes = await file.read()
    result = upload_cms_image(
        folder=folder,
        content_type=file.content_type or "",
        data=raw_bytes,
    )
    _audit(
        db,
        owner,
        "CMS_MEDIA_UPLOADED",
        "storage_object",
        result["path"],
        {"bucket": result["bucket"], "size_bytes": result["size_bytes"]},
    )
    db.commit()
    return MediaUploadResponse(**result)


@router.delete(
    "/owner/cms/media",
    summary="Delete a CMS image from Supabase Storage (Owner only)",
)
def owner_delete_media(
    payload: MediaDeleteRequest,
    owner: AuthenticatedUser = Depends(require_owner),
    db: Session = Depends(get_db),
) -> dict:
    delete_cms_image(path=payload.path)
    _audit(db, owner, "CMS_MEDIA_DELETED", "storage_object", payload.path)
    db.commit()
    return {"success": True, "deleted": payload.path}

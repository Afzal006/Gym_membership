"""Supabase Storage helper for Owner-only CMS image management (backend-only).

SECURITY RULES:
  - Service-role credentials stay strictly on the backend.
  - Allows only JPG, JPEG, PNG, and WEBP images up to 5 MB.
  - Rejects path traversal attempts on delete.
"""

from pathlib import PurePosixPath
import uuid

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.services.supabase_client import get_supabase_admin_client

ALLOWED_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
ALLOWED_FOLDERS = {"gallery", "trainers", "facilities", "website"}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


def upload_cms_image(
    *,
    folder: str,
    content_type: str,
    data: bytes,
) -> dict:
    """Validate and upload an image to the configured Supabase Storage bucket."""
    normalized_folder = folder.strip().lower()
    if normalized_folder not in ALLOWED_FOLDERS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid folder. Allowed folders: {', '.join(sorted(ALLOWED_FOLDERS))}.",
        )

    normalized_type = (content_type or "").split(";", 1)[0].strip().lower()
    ext = ALLOWED_CONTENT_TYPES.get(normalized_type)
    if ext is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Allowed formats: JPG, PNG, WEBP.",
        )

    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    if len(data) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image size exceeds the 5 MB limit.",
        )

    settings = get_settings()
    bucket = settings.SUPABASE_STORAGE_BUCKET.strip() or "fitzone-media"
    object_path = f"{normalized_folder}/{uuid.uuid4().hex}{ext}"

    try:
        sb = get_supabase_admin_client()
        sb.storage.from_(bucket).upload(
            path=object_path,
            file=data,
            file_options={"content-type": normalized_type, "upsert": "false"},
        )
        public_url = sb.storage.from_(bucket).get_public_url(object_path)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Supabase Storage upload failed: {type(exc).__name__}",
        ) from exc

    return {
        "bucket": bucket,
        "path": object_path,
        "public_url": public_url,
        "content_type": normalized_type,
        "size_bytes": len(data),
    }


def delete_cms_image(*, path: str) -> None:
    """Safely remove an object from the configured Supabase Storage bucket."""
    cleaned = path.strip().lstrip("/")
    pure = PurePosixPath(cleaned)
    if not cleaned or ".." in pure.parts or pure.parts[0] not in ALLOWED_FOLDERS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid storage object path.",
        )

    settings = get_settings()
    bucket = settings.SUPABASE_STORAGE_BUCKET.strip() or "fitzone-media"
    try:
        sb = get_supabase_admin_client()
        sb.storage.from_(bucket).remove([cleaned])
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Supabase Storage delete failed: {type(exc).__name__}",
        ) from exc

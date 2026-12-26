"""Official Razorpay Test Mode SDK service (backend-only).

SECURITY RULES:
  - Test Mode ONLY (`rzp_test_*`). Live keys (`rzp_live_*`) are explicitly rejected.
  - NEVER trust payment success claims sent directly by the frontend.
  - Verify all payment and webhook signatures server-side using the official SDK.
  - NEVER expose PAYMENT_KEY_SECRET or PAYMENT_WEBHOOK_SECRET in API responses.
"""

from decimal import Decimal
import hashlib
import hmac
from typing import Any, Optional

from app.core.config import Settings, get_settings


def _get_client(settings: Settings) -> Any:
    if settings.is_razorpay_live_key_present:
        raise RuntimeError(
            "Live Razorpay keys (rzp_live_*) are blocked. Use Test Mode keys (rzp_test_*) only."
        )
    if not settings.is_payment_configured:
        raise RuntimeError(
            "Razorpay Test Mode credentials are not configured in backend/.env."
        )
    import razorpay

    return razorpay.Client(
        auth=(settings.PAYMENT_KEY_ID.strip(), settings.PAYMENT_KEY_SECRET.strip())
    )


def create_razorpay_order(
    *,
    amount_inr: Decimal,
    receipt: str,
    notes: Optional[dict[str, str]] = None,
    settings: Optional[Settings] = None,
) -> dict[str, Any]:
    """Create a real Razorpay Test Mode order for the given INR amount."""
    cfg = settings or get_settings()
    client = _get_client(cfg)
    amount_paise = int((amount_inr * 100).quantize(Decimal("1")))
    order_payload: dict[str, Any] = {
        "amount": amount_paise,
        "currency": "INR",
        "receipt": receipt[:40],
        "notes": notes or {},
    }
    order = client.order.create(data=order_payload)
    return {
        "order_id": str(order["id"]),
        "amount_paise": int(order["amount"]),
        "currency": str(order["currency"]),
    }


def create_razorpay_refund(
    *,
    payment_id: str,
    amount_inr: Decimal,
    receipt: str,
    notes: Optional[dict[str, str]] = None,
    settings: Optional[Settings] = None,
) -> dict[str, Any]:
    """Initiate a full Razorpay Test Mode refund using the official SDK."""
    cfg = settings or get_settings()
    client = _get_client(cfg)
    amount_paise = int((amount_inr * 100).quantize(Decimal("1")))
    payload: dict[str, Any] = {
        "amount": amount_paise,
        "speed": "normal",
        "receipt": receipt[:40],
        "notes": notes or {},
    }
    refund = client.payment.refund(payment_id.strip(), payload)
    return {
        "refund_id": str(refund["id"]),
        "amount_paise": int(refund.get("amount", amount_paise)),
        "currency": str(refund.get("currency", "INR")),
        "status": str(refund.get("status", "pending")).lower(),
    }


def verify_payment_signature(
    *,
    order_id: str,
    payment_id: str,
    signature: str,
    settings: Optional[Settings] = None,
) -> bool:
    """Verify Razorpay Checkout payment signature using the official SDK."""
    cfg = settings or get_settings()
    if not cfg.is_payment_configured:
        return False

    try:
        client = _get_client(cfg)
        client.utility.verify_payment_signature(
            {
                "razorpay_order_id": order_id.strip(),
                "razorpay_payment_id": payment_id.strip(),
                "razorpay_signature": signature.strip(),
            }
        )
        return True
    except Exception:  # noqa: BLE001
        return False


def verify_webhook_signature(
    *,
    raw_body: bytes,
    signature_header: str,
    settings: Optional[Settings] = None,
) -> bool:
    """Verify Razorpay webhook X-Razorpay-Signature header using webhook secret."""
    cfg = settings or get_settings()
    webhook_secret = cfg.PAYMENT_WEBHOOK_SECRET.strip()
    if not webhook_secret or not signature_header:
        return False

    try:
        body_text = raw_body.decode("utf-8")
        client = _get_client(cfg)
        client.utility.verify_webhook_signature(
            body_text, signature_header.strip(), webhook_secret
        )
        return True
    except Exception:  # noqa: BLE001
        # Constant-time HMAC-SHA256 fallback using raw bytes
        expected = hmac.new(
            webhook_secret.encode("utf-8"), raw_body, hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(expected, signature_header.strip())

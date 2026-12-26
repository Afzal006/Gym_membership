"""Secure initial Gym Owner setup helper (Stage 3).

USAGE (after creating the Owner account in Supabase Dashboard -> Authentication -> Users):
    python -m scripts.bootstrap_owner --auth-user-id <SUPABASE_AUTH_UID> --email <OWNER_EMAIL> --full-name "<OWNER_NAME>"

SECURITY:
  - Never hardcodes passwords or emails.
  - Never exposes Supabase secret keys.
  - Refuses to overwrite an existing STAFF profile into OWNER accidentally unless updated manually.
"""

import argparse
import uuid

from sqlalchemy import select

from app.database.session import get_session_factory
from app.models import Profile


def main() -> None:
    parser = argparse.ArgumentParser(description="Link an existing Supabase Auth user as FITZONE OWNER.")
    parser.add_argument("--auth-user-id", required=True, help="UUID from Supabase Auth -> Users")
    parser.add_argument("--email", required=True, help="Owner email matching Supabase Auth")
    parser.add_argument("--full-name", required=True, help="Owner display name")
    parser.add_argument("--phone", default=None, help="Optional contact phone")
    args = parser.parse_args()

    auth_uid = uuid.UUID(args.auth_user_id.strip())
    email = args.email.strip().lower()

    session_factory = get_session_factory()
    with session_factory() as db:
        existing = db.scalar(select(Profile).where(Profile.auth_user_id == auth_uid))
        if existing:
            print(f"Auth user {auth_uid} is already linked to profile {existing.email} (role={existing.role}).")
            return

        by_email = db.scalar(select(Profile).where(Profile.email == email))
        if by_email:
            if by_email.role != "OWNER":
                raise RuntimeError(
                    f"Profile {email} already exists with role={by_email.role}. Refusing to escalate role."
                )
            by_email.auth_user_id = auth_uid
            by_email.is_active = True
            db.commit()
            print(f"Linked existing OWNER profile {email} to Supabase Auth user {auth_uid}.")
            return

        owner = Profile(
            auth_user_id=auth_uid,
            full_name=args.full_name.strip(),
            email=email,
            phone=args.phone,
            role="OWNER",
            is_active=True,
        )
        db.add(owner)
        db.commit()
        print(f"Created OWNER profile for {email} linked to Supabase Auth user {auth_uid}.")


if __name__ == "__main__":
    main()

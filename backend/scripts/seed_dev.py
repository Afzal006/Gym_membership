"""OPTIONAL development seed script for FITZONE (Stage 2).

WARNING:
  - Development / local testing ONLY.
  - Does NOT create Supabase Auth users (Stage 3 handles authentication).
  - Does NOT insert 300 leads automatically.
  - Safe & idempotent: checks existing records before inserting.

Usage (after applying Alembic migrations and configuring backend/.env):
    python -m scripts.seed_dev
"""

from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import select

from app.core.config import get_settings
from app.database.session import get_session_factory
from app.models import (
    Customer,
    Enquiry,
    FAQ,
    Facility,
    GymSetting,
    MembershipPlan,
    Offer,
    Profile,
    StaffProfile,
    Trainer,
    WebsiteContent,
)


def run_seed() -> None:
    settings = get_settings()
    if settings.APP_ENV.lower() == "production":
        raise RuntimeError("Refusing to run dev seed script when APP_ENV=production.")

    session_factory = get_session_factory()
    with session_factory() as db:
        # 1. One demo Gym Owner profile (no auth_user_id until Stage 3)
        owner = db.scalar(select(Profile).where(Profile.email == "owner@fitzone.demo"))
        if not owner:
            owner = Profile(
                full_name="Aravind Natarajan",
                email="owner@fitzone.demo",
                phone="9840011000",
                role="OWNER",
                is_active=True,
            )
            db.add(owner)

        # 2. Two demo Front-desk Staff profiles (no auth_user_id until Stage 3)
        staff_seed = [
            ("Kavya Subramanian", "staff@fitzone.demo", "9840011001", "EMP-001", "Front-desk Executive"),
            ("Rohan Venkatesh", "rohan.staff@fitzone.demo", "9840011002", "EMP-002", "Front-desk Executive"),
        ]
        staff_records: list[StaffProfile] = []
        for full_name, email, phone, emp_id, designation in staff_seed:
            prof = db.scalar(select(Profile).where(Profile.email == email))
            if not prof:
                prof = Profile(
                    full_name=full_name,
                    email=email,
                    phone=phone,
                    role="STAFF",
                    is_active=True,
                )
                db.add(prof)
                db.flush()
            sp = db.scalar(select(StaffProfile).where(StaffProfile.employee_id == emp_id))
            if not sp:
                sp = StaffProfile(
                    profile_id=prof.id,
                    employee_id=emp_id,
                    designation=designation,
                    joining_date=date(2025, 1, 15),
                    is_active=True,
                )
                db.add(sp)
                db.flush()
            staff_records.append(sp)

        # 3. Sample customers & enquiries (small dev set only)
        sample_customers = [
            ("Karthikeyan Selvam", "9840100001", "karthik@example.com", "Muscle gain", "Looking for evening strength batch for beginners."),
            ("Shalini Menon", "9840100002", "shalini@example.com", "Weight loss", "Interested in the morning ladies-only batch and ₹199 trial."),
            ("Pradeep Nair", "9840100003", None, "General fitness", "Quarterly plan price evlo?"),
        ]
        for idx, (name, phone, email, goal, message) in enumerate(sample_customers):
            cust = db.scalar(select(Customer).where(Customer.phone == phone))
            if not cust:
                cust = Customer(full_name=name, phone=phone, email=email, fitness_goal=goal)
                db.add(cust)
                db.flush()
                db.add(
                    Enquiry(
                        customer_id=cust.id,
                        message=message,
                        preferred_contact_time="Evening (5 PM - 9 PM)",
                        membership_interest="Membership",
                        enquiry_source="Website",
                        assigned_staff_id=staff_records[idx % len(staff_records)].id,
                        status="NEW",
                        created_at=datetime.now(timezone.utc),
                    )
                )

        # 4. Sample GST-inclusive membership plans
        plans = [
            ("Monthly Flex", "Ideal for trying out FITZONE.", Decimal("2124.00"), 1, ["Full Strength & Cardio access", "Locker & shower facility"]),
            ("Quarterly Transform", "Most popular 90-day plan.", Decimal("5310.00"), 3, ["Everything in Monthly Flex", "2 intro PT sessions", "10 freeze days"]),
            ("Annual Peak", "Best value year-round plan.", Decimal("17110.00"), 12, ["Everything in Quarterly", "6 PT sessions", "Steam room access"]),
        ]
        for name, desc, price, months, includes in plans:
            if not db.scalar(select(MembershipPlan).where(MembershipPlan.name == name)):
                db.add(
                    MembershipPlan(
                        name=name,
                        description=desc,
                        price=price,
                        duration_months=months,
                        includes_json=includes,
                        is_active=True,
                    )
                )

        # 5. Sample trainers
        trainers = [
            ("Arjun Krishnan", "Head Strength Coach", "9 Years", "Leads strength and progressive overload programming."),
            ("Priya Sundaram", "Senior Transformation Coach", "7 Years", "Specializes in sustainable fat loss and ladies-only batches."),
            ("Karthik Raj", "Athletic Performance Coach", "6 Years", "Functional conditioning, kettlebells, and HIIT."),
        ]
        for full_name, desig, exp, bio in trainers:
            if not db.scalar(select(Trainer).where(Trainer.full_name == full_name)):
                db.add(
                    Trainer(
                        full_name=full_name,
                        designation=desig,
                        experience=exp,
                        bio=bio,
                        is_active=True,
                    )
                )

        # 6. Sample FAQs (English, Tamil, Tanglish — clearly demo data)
        faqs = [
            (
                "What are your gym timings?",
                "[DEMO] Mon–Fri: 5:30 AM – 10:30 PM, Sat: 6:00 AM – 9:00 PM, Sun: 7:00 AM – 1:00 PM (open gym floor only).",
                "English",
                1,
            ),
            (
                "How much is a trial session?",
                "[DEMO] A single-day guided trial pass is ₹199, adjusted against your membership if you join within 7 days.",
                "English",
                2,
            ),
            (
                "Do you have a swimming pool?",
                "[DEMO] No, FITZONE does not have a swimming pool. We focus on strength training, cardio, functional turf, and a ladies-only studio.",
                "English",
                3,
            ),
            (
                "Ladies batch irukka?",
                "[DEMO] Aamam! Morning (9:30 AM – 11:00 AM) and Evening (4:00 PM – 5:30 PM) batches Coach Priya Sundaram lead panraanga.",
                "Tanglish",
                4,
            ),
            (
                "உங்கள் ஜிம் உறுப்பினர் திட்டங்கள் என்ன?",
                "[DEMO] எங்களிடம் Monthly Flex (₹2,124), Quarterly Transform (₹5,310), மற்றும் Annual Peak (₹17,110) GST உட்பட demo திட்டங்கள் உள்ளன.",
                "Tamil",
                5,
            ),
        ]
        for q, a, lang, order in faqs:
            if not db.scalar(select(FAQ).where(FAQ.question == q)):
                db.add(FAQ(question=q, answer=a, language=lang, is_published=True, display_order=order))

        # 7. Sample gym settings (clearly demo data)
        settings_seed = [
            (
                "timings",
                {
                    "is_demo": True,
                    "weekdays": "5:30 AM – 10:30 PM",
                    "saturday": "6:00 AM – 9:00 PM",
                    "sunday": "7:00 AM – 1:00 PM (open gym floor only)",
                    "holidays": "Closed on Pongal, Independence Day, and Diwali",
                },
            ),
            (
                "contact",
                {
                    "is_demo": True,
                    "phone": "+91 98400 00000 (DEMO)",
                    "email": "hello@fitzone.demo",
                    "address": "Chennai, Tamil Nadu (Demo Address)",
                    "parking": "Complimentary two-wheeler and limited four-wheeler parking",
                },
            ),
            (
                "trial_policy",
                {
                    "is_demo": True,
                    "trial_price_inr": 199,
                    "adjustment_window_days": 7,
                    "reschedule_notice_hours": 2,
                },
            ),
        ]
        for key, value in settings_seed:
            if not db.scalar(select(GymSetting).where(GymSetting.setting_key == key)):
                db.add(GymSetting(setting_key=key, setting_value=value))

        # 8. Sample published website content (clearly demo data)
        content_seed = [
            (
                "hero",
                {
                    "is_demo": True,
                    "brand_name": "FITZONE",
                    "headline": "Build Your Stronger Self",
                    "subtitle": "Strength, conditioning, and guided coaching in Chennai (demo content).",
                },
            ),
            (
                "about",
                {
                    "is_demo": True,
                    "summary": "FITZONE offers structured strength training, cardio, functional turf, and dedicated ladies-only batches led by certified coaches.",
                },
            ),
        ]
        for section_key, payload in content_seed:
            if not db.scalar(select(WebsiteContent).where(WebsiteContent.section_key == section_key)):
                db.add(
                    WebsiteContent(
                        section_key=section_key,
                        content_json=payload,
                        is_published=True,
                    )
                )

        # 9. Sample facilities (clearly demo data)
        facilities_seed = [
            ("Heavy Strength & Free-Weights Zone", "[DEMO] 4 power racks, calibrated plates, and dumbbells from 2.5 to 50 kg."),
            ("Cardio Deck", "[DEMO] Commercial treadmills, ellipticals, stair climbers, and rowers."),
            ("25m Functional Turf", "[DEMO] Sleds, battle ropes, kettlebells, and plyometric rigs."),
            ("Ladies-Only Studio", "[DEMO] Private coached strength and conditioning studio for women."),
            ("Recovery & Lockers", "[DEMO] Digital lockers, hot showers, and steam room (Annual Peak plan)."),
        ]
        for fac_name, fac_desc in facilities_seed:
            if not db.scalar(select(Facility).where(Facility.name == fac_name)):
                db.add(Facility(name=fac_name, description=fac_desc, is_active=True))

        # 10. Sample offers (clearly demo data)
        offers_seed = [
            (
                "Demo Launch Offer",
                "[DEMO] Introductory discount on Quarterly Transform membership.",
                "10% OFF (DEMO)",
                date(2026, 1, 1),
                date(2026, 12, 31),
            ),
            (
                "Student Fitness Pass (Demo)",
                "[DEMO] Valid student ID required at the front desk.",
                "15% OFF Monthly Flex (DEMO)",
                date(2026, 1, 1),
                date(2026, 12, 31),
            ),
        ]
        for title, desc, discount, start_d, end_d in offers_seed:
            if not db.scalar(select(Offer).where(Offer.title == title)):
                db.add(
                    Offer(
                        title=title,
                        description=desc,
                        discount=discount,
                        start_date=start_d,
                        end_date=end_d,
                        is_active=True,
                    )
                )

        db.commit()
        print("Dev seed completed successfully (public CMS demo data + no Auth users created).")


if __name__ == "__main__":
    run_seed()

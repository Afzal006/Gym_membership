# FITZONE – AI-Powered Gym Website & Customer Enquiry Management System

FITZONE is a full-stack gym website, trial booking platform, customer enquiry CRM, and AI-assisted management system built with **Next.js (React + TypeScript + Tailwind CSS)**, **FastAPI (Python + SQLAlchemy 2 + Alembic)**, **Supabase (PostgreSQL + Auth + Storage)**, **Gemini AI**, and **Razorpay Test Mode**.

## Key Features

### Public Website (Visitors — No Login Required)
- Live CMS-driven homepage, plans, offers, trainers, facilities, gallery, timings, and contact pages
- Validated visitor enquiry form (`POST /api/v1/enquiries`) with customer deduplication and max 3 enquiries/phone/day
- Grounded multilingual AI FAQ chatbot (English, Tamil, and Tanglish) backed strictly by published CMS records
- Trial slot booking (`₹199`) with row-level locking (`SELECT ... FOR UPDATE`), 2-hour reschedule/cancel cutoff, 24-hour refund eligibility, and Razorpay Test Mode Checkout.js verification

### Front-Desk Staff Portal (`/dashboard/staff`)
- Supabase Auth login with backend JWKS JWT verification and strict `STAFF` RBAC
- Assigned-leads-only CRM view (cannot access unassigned or other staff leads)
- Lead status updates, notes, follow-up scheduling/completion, and overdue follow-up tracking
- AI lead analysis (`HOT` / `WARM` / `COLD` / `NEEDS_REVIEW`) and human-in-the-loop bilingual follow-up drafts (generate → edit → approve → manual mark sent)

### Gym Owner / Admin Console (`/dashboard/owner`)
- Strict `OWNER` RBAC (no Sales Manager role exists)
- Lead overview, full enquiry listing, and staff lead assignment/reassignment
- Staff account invitation (Supabase Auth), activation, and deactivation
- Live CMS editor (content + version history, plans, offers, trainers, facilities, FAQs, settings)
- Image upload & deletion via FastAPI to Supabase Storage (`fitzone-media`)
- Trial slot creation/editing/deactivation, booking list, and one-time `₹199` membership fee adjustment (7-day window)
- Razorpay Test Mode refund processing & webhook idempotency backend
- SQL-aggregated analytics & reports backend (IST `Asia/Kolkata` boundaries)

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| Frontend | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts |
| Backend | Python, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, `pg8000`, `httpx`, `razorpay` SDK |
| Database & Auth | Supabase PostgreSQL (27 tables, RLS enabled on 27/27), Supabase Auth (JWKS), Supabase Storage |
| AI Provider | Configurable backend-only AI provider (Gemini configured via `backend/.env`) |
| Payments | Razorpay Test Mode (`rzp_test_*` only — live keys explicitly blocked) |

## Repository Structure

```text
Gym_membership_plan/
├── backend/
│   ├── alembic/             # Alembic migration scripts
│   ├── app/
│   │   ├── api/v1/          # FastAPI routers & endpoints
│   │   ├── core/            # Config, settings & JWKS RBAC security
│   │   ├── database/        # SQLAlchemy engine, base & sessions
│   │   ├── models/          # 27 SQLAlchemy 2 ORM models
│   │   ├── schemas/         # Pydantic v2 request/response schemas
│   │   ├── services/        # AI, Supabase Storage & Razorpay services
│   │   └── main.py          # FastAPI app entrypoint
│   ├── scripts/             # Owner bootstrap & optional dev seed scripts
│   ├── supabase/            # Stage 2 & Stage 3 RLS SQL policies
│   ├── tests/               # Pytest suite (isolated SQLite, never touches live DB)
│   ├── alembic.ini
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/             # Next.js App Router pages
│   │   ├── components/      # Public, Auth, Chatbot, Form & Owner UI components
│   │   └── lib/             # Typed API clients & hooks
│   ├── package.json
│   └── .env.example
├── README.md
└── .gitignore
```

## Local Setup

### 1. Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Fill in your real Supabase, Gemini AI, and Razorpay Test Mode keys in backend/.env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health check: `http://127.0.0.1:8000/api/v1/health`

### 2. Frontend (Next.js)
```powershell
cd frontend
npm install
copy .env.example .env.local
# Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and NEXT_PUBLIC_API_BASE_URL
npm run dev -- --port 3000
```

Open: `http://localhost:3000`

### 3. Database & Initial Owner Setup
1. Apply Alembic migrations (`alembic upgrade head` inside `backend/`).
2. Run `backend/supabase/rls_policies.sql` followed by `backend/supabase/rls_policies_stage3.sql` in the Supabase SQL Editor.
3. Create the `fitzone-media` public bucket in Supabase Storage.
4. Create your Owner account in Supabase Auth, then link it:
   ```powershell
   .\.venv\Scripts\python.exe -m scripts.bootstrap_owner --auth-user-id <UUID> --email <OWNER_EMAIL> --full-name "<NAME>"
   ```

## Security Notes
- Never commit `backend/.env`, `frontend/.env.local`, API keys, database passwords, or service-role keys.
- All privileged operations (Supabase Storage uploads, AI calls, Razorpay orders/verification/refunds, Owner/Staff RBAC) run strictly on the FastAPI backend.
- Live Razorpay keys (`rzp_live_*`) are explicitly blocked in Test Mode configuration.

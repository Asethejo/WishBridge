# WishBridge: Where Wishes Find Their Angels

An anonymous wish-fulfilment platform. People post wishes (essential needs or dreams); verified supporters fund them, fully or partly, anonymously if they prefer.

**Demo mode by default.** Contributions are simulated; no money moves.

## Run locally

### Docker (easiest)
```bash
docker compose up --build
```
- App: http://localhost:8080 · API docs: http://localhost:8000/docs

### Python and Node
```bash
# Backend (Python 3.11+)
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
SEED_DEMO=true uvicorn app.main:app --reload       # http://localhost:8000/docs

# Frontend (Node 20+), new terminal
cd frontend
npm install
npm run dev                                         # http://localhost:5173
```
Local emails (verification, password reset) print to the backend terminal because `EMAIL_PROVIDER=console`. Copy the link from there.

Demo accounts exist only when `SEED_DEMO=true` (password `Demo@12345`): creator, donor, admin @wishbridge.demo.

### Create your own administrator (any environment)
```bash
cd backend && python -m app.bootstrap
```
Or set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before starting the server.

### Tests
```bash
cd backend && pytest -q
cd frontend && npm run build
```

## Deploy
See **DEPLOYMENT_CHECKLIST.md**. In short: Neon (database), Render (API, `render.yaml` included), Vercel (frontend, `vercel.json` included), and an SMTP provider for email.

## Features
- Accounts: registration, email verification, password reset (single-use links), JWT access and refresh tokens, login rate limiting, data export, account deletion request
- Roles: wish creator, donor/angel, both, administrator
- Wishes: create, edit, withdraw, admin verification with reasons, 16 categories, urgency, deadlines
- Discovery: search, filters, sorting, random verified wish, save to wishlist
- Support: simulated contributions with overfunding and duplicate protection; fulfilment confirmation
- Dashboards: donor (Recharts), creator, administrator (metrics, fraud queue, user suspension, audit log, CSV export)
- Notifications: in-app, plus email for verified users (switch off with `EMAIL_NOTIFICATIONS=false`)
- AI (CPU-only, free): category prediction, budget-aware semantic matching with explanations, advisory fraud signals routed to humans, writing assistant

## Not yet built
Live payments, KYC document upload, Alembic migrations, Random Forest fraud model with evaluation metrics, Tamil/Hindi/Telugu translation and voice input, organisation accounts, and server-side logout revocation.

## Security
- Production refuses to start with a weak `JWT_SECRET` or without SMTP email.
- Password reset and verification links expire, and reset links are single-use.
- Public endpoints never return verification documents, emails, or hidden donor and beneficiary identities.
- Never commit `.env` files or secrets.

## Help types: money is not the answer to everything
Each wish has a help type:
- **Money** (`funding`): costs such as a laptop, course fees, equipment, or medical items. Supporters contribute funds.
- **Connections & referrals** (`connection`): job and career needs. Supporters offer a referral, resume review, or introduction. No money is requested.
- **Skills & mentorship** (`skills`): coaching, tutoring, interview practice, or a skills session.

How help works for non-money wishes:
1. A helper sends an offer describing the help and, optionally, a contact.
2. The creator accepts or declines. Helper contact details are revealed to the creator only after acceptance.
3. The creator's private profile (skills and experience) and email are revealed to a helper only after the creator accepts that helper.

Safety: offers and job-related wishes that ask for fees, deposits, or "send money" are rejected. The assistant also explains that money cannot buy a job. Job-scam warnings appear on every help offer.

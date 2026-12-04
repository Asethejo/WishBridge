# Deployment checklist

Work through this before sharing the link with real people.

## 1. Accounts and services (all free tiers)
- [ ] GitHub repository created and pushed (`.env` is git-ignored)
- [ ] Neon Postgres database created; connection string copied
- [ ] Email sender configured (for example Brevo's free SMTP relay, or Gmail with an app password). Verify it sends by registering a test account.
- [ ] Render web service created from the repo (root directory `backend`, Docker)
- [ ] Vercel project created from the repo (root directory `frontend`)

## 2. Environment variables on Render
- [ ] `ENV=production`
- [ ] `JWT_SECRET` is a random string of 32+ characters (never the default)
- [ ] `DEMO_MODE=false` and `SEED_DEMO=false` (no demo accounts or fake wishes)
- [ ] `DATABASE_URL`, `CORS_ORIGINS`, `FRONTEND_URL` set to your real URLs
- [ ] `EMAIL_PROVIDER=smtp` plus SMTP settings
- [ ] `ADMIN_EMAIL` and `ADMIN_PASSWORD` set, then deploy. The administrator is created on startup. Remove `ADMIN_PASSWORD` afterwards; the account keeps its password.

The app refuses to start in production if `JWT_SECRET` is weak or email is not SMTP.

## 3. Environment variables on Vercel
- [ ] `VITE_API_URL=https://<your-render-service>.onrender.com/api`

## 4. Legal and content (required before public launch)
- [ ] Replace the `[add your contact email]` placeholders on the Privacy and Terms pages
- [ ] Have a qualified lawyer review both documents for your country (the drafts are not legal advice)
- [ ] Decide on retention periods for account and financial records
- [ ] Confirm you are not presenting simulated support as real donations (`DEMO_MODE=false` only once live payments are integrated and licensed)

## 5. Smoke test (after deploy)
- [ ] Open the site, register, receive the verification email, and verify it
- [ ] Request a password reset and complete it
- [ ] Create a wish as a creator, then approve it as the administrator
- [ ] Confirm a suspended test account cannot sign in
- [ ] Download your data export from the API (`GET /api/users/me/export`)
- [ ] Check `/api/health` returns `ok`

## 6. Known limits to communicate to users
- Free hosting sleeps when idle; the first load can take about 30 seconds.
- Login and sign-up are rate limited per IP. The limiter is in memory, so a restart resets it.
- Support on the platform is not a real payment until a licensed payment provider is connected.

## 7. Before scaling beyond testers
- [ ] Add Alembic migrations for any schema change (the app currently creates tables on startup)
- [ ] Move rate limiting to a shared store such as Redis if you run more than one instance
- [ ] Set up backups in Neon and test a restore
- [ ] Add error monitoring (for example Sentry's free tier)

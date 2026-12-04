# Free email setup (Brevo)

WishBridge sends verification and password-reset codes by email. Brevo's free plan sends about 300 emails per day, which is enough for early users.

## 1. Create a Brevo account
Sign up at brevo.com (free plan).

## 2. Verify a sender address
Brevo → Senders & IP → Senders → Add a sender. Use an address you control (for example your Gmail). Click the confirmation link Brevo emails you.

## 3. Get SMTP credentials
Brevo → SMTP & API → SMTP tab:
- **SMTP server:** smtp-relay.brevo.com
- **Port:** 587
- **Login:** your Brevo login email
- **Password:** click "Generate a new SMTP key" and copy it

## 4. Run WishBridge with email on (PowerShell)
```powershell
$env:EMAIL_PROVIDER = "smtp"
$env:SMTP_HOST = "smtp-relay.brevo.com"
$env:SMTP_PORT = "587"
$env:SMTP_USER = "your-brevo-login@example.com"
$env:SMTP_PASSWORD = "your-smtp-key"
$env:EMAIL_FROM = "WishBridge <your-verified-sender@example.com>"
$env:SEED_DEMO = "true"
uvicorn app.main:app --reload
```
Users now receive real codes in their inbox.

## 5. Production
Put the same variables in Render's Environment tab (see `render.yaml`). Never commit the SMTP key.

## Troubleshooting
- **"We could not send the email":** check the SMTP key, the sender verification, and the backend terminal for the error.
- **Email lands in spam:** add SPF and DKIM records from Brevo's Senders & IP page to your domain. Gmail sender addresses work for testing but land in spam more often.
- **No email at all:** make sure `EMAIL_PROVIDER` is `smtp` in the same terminal you start the backend from.

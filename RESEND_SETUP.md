# Email via Resend - setup

Code: backend/src/services/emailService.js (the only file that sends email).
If RESEND_API_KEY is set, ALL emails go through Resend: signup OTP, password reset,
udhaar reminders, payment confirmations and the daily digest. If it is not set,
the old Gmail API path is used as before.
"Sign in with Google" is a different feature and is NOT affected. Keep GOOGLE_CLIENT_ID.

## 1. Add two lines to backend/.env (and to Render -> Environment)

    RESEND_API_KEY=re_xxxxxxxxxxxxxxxx
    RESEND_FROM_EMAIL=Saarthi.ai <onboarding@resend.dev>

Create the key at resend.com -> API keys -> Create API key (permission: "Sending access").
The key is shown only once. Never paste it in chat or commit it.
You can leave the old GOOGLE_REFRESH_TOKEN / GMAIL_SENDER_EMAIL lines; they are ignored
while RESEND_API_KEY is set.

## 2. Test mode (no domain yet)

With from = onboarding@resend.dev, Resend delivers ONLY to the email you signed up to
Resend with. Anything else returns 403 "You can only send testing emails to your own
email address". So test by signing up / sending a reminder to your own address.

## 3. Real use (send to customers and other shop owners)

1. resend.com -> Domains -> Add Domain (you need a domain you own).
2. Add the DNS records Resend shows (SPF, DKIM) at your domain registrar, click Verify.
3. Change the from address, for example:

       RESEND_FROM_EMAIL=Saarthi.ai <noreply@yourdomain.com>

4. Restart the backend / redeploy on Render.

Free plan limits (per Resend docs): 100 emails/day and 3,000/month.

## 4. Check it worked

resend.com -> Emails (the page in your screenshot) lists every sent email and its status.
Backend logs print "sendEmail (resend) error: ..." with the reason if something fails.

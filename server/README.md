# McDoris backend (Next.js + TypeScript + MongoDB)

Steps 1-5: foundation, staff, catalogue, cart, image uploads, settings, checkout and payments (Clover, plus a test-only mock), admin order management and order emails.
Endpoints follow docs/API_CONTRACT.md (base path /api/v1).

## Run it
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in (MongoDB URI, SESSION_SECRET, APP_URL).
3. Create the first owner account (once):
   `OWNER_EMAIL=you@example.com OWNER_PASSWORD='a-long-password' npm run seed:owner`
4. `npm run dev`, then open `/api/v1/health`.

## Checks
`npm run typecheck` · `npm test` · `npm run build`

## Built so far
- Customer auth: csrf, register, login, logout, me
- Staff auth: login, logout, me, change-password; staff list/add/edit (owner adds admins, sets roles, disables, resets passwords)
- Public catalogue: categories (tree, by slug), products (search, filters, sort, paging), product detail, related, by-ids
- Admin catalogue: categories and products (create, edit, archive), with validation, audit log and role checks
- Models: User, Session, Category, Product, AuditLog, RateLimit

## Security in place
scrypt password hashing; hashed server-side sessions in httpOnly/Secure/SameSite cookies (admin: Strict, 8h); CSRF
double-submit plus Origin check on every state-changing call; MongoDB-backed rate limits; lockout after 5 failed logins;
roles checked on every admin call and never accepted from request bodies; strict input validation (unknown fields
rejected, https-only image links, integer cents); access changes sign the person out immediately; last owner cannot be
removed; append-only audit log; security headers; request size cap; internal errors never leaked.

## Payments: testing without Clover
Leave `PAYMENT_PROVIDER=mock`. Create an order with POST /checkout/orders, then "pay" it with
`POST /api/v1/webhooks/mock {"orderNumber":"MD-100001","outcome":"approved"}` (this route does not exist in production).

## Going live with Clover (when the client has the details)
Set `PAYMENT_PROVIDER=clover`, `CLOVER_ENV`, `CLOVER_MERCHANT_ID`, `CLOVER_API_TOKEN`, `CLOVER_WEBHOOK_SECRET` in the host's
environment settings (never in code). In the Clover dashboard (Hosted Checkout settings) set the return address to
`<APP_URL>/order/confirmation` and the webhook address to `<APP_URL>/api/v1/webhooks/clover`. Test in the sandbox first.

## Emails
`EMAIL_PROVIDER=console` prints emails in the terminal for testing. For real emails use Resend: create an account, verify the
shop's domain (it gives you DNS records to add; do this carefully so business email keeps working), then set
`EMAIL_PROVIDER=resend`, `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `McDoris Fashion & Fabrics <orders@mcdorisfashion.com>`).
Set the shop's "notificationEmail" in Settings to receive new-order alerts.

## Shipping, tax, store details
Edit in the admin (Settings) or via `PATCH /api/v1/admin/settings`. Starting values in `src/lib/settings.ts` marked PLACEHOLDER
are NOT real business decisions: tax is off and shipping prices are examples until the client confirms.

## Scheduled job
Call `GET /api/v1/jobs/clover-sync` every 5 minutes to keep stock in step with Clover (see `docs/CLOVER_INVENTORY.md`; it does nothing until the owner switches the sync on). Call `GET /api/v1/jobs/release-expired` every 10-15 minutes with `Authorization: Bearer <CRON_SECRET>` to release unpaid orders' stock.

## Not yet built
WhatsApp/SMS, bookings, reviews, wishlist, coupons, loyalty,
content pages, cart merge on sign-in, customer account pages, email verification and password reset, two-step verification.

## Customer accounts (step 6)
Email verification and password-reset links point to `${APP_URL}/verify-email?token=…` and `${APP_URL}/reset-password?token=…`; the frontend must have those pages. Emails need `EMAIL_PROVIDER=resend` plus a verified sender domain to be delivered; with `console` they print to the server log.

## Bookings (step 8)
Double-booking is prevented by unique 5-minute "lock" rows (collection `bookinglocks`), so two people clicking the same slot cannot both succeed. Hourly reminder emails need a scheduler calling `GET /api/v1/jobs/booking-reminders` with `Authorization: Bearer <CRON_SECRET>` (same as `jobs/release-expired`). Opening hours default to the shop's old-site hours and are placeholders until the client confirms them.

## SMS, WhatsApp and cart reminders (step 10)
See `docs/MESSAGING.md` for setup, the WhatsApp template wording to submit to Meta, and the hourly job `GET /api/v1/jobs/abandoned-carts`.

## Blog and newsletter

Blog posts are content of kind `post`. Newsletter sign-up uses double opt-in; staff write and send newsletters from the admin. Call `GET /api/v1/jobs/newsletter` every minute (same Bearer secret) so queued newsletters go out. See `docs/MESSAGING.md`.

## Testing everything (Postman)
`docs/LOCAL_SETUP.md` explains how to run the backend locally and import `docs/postman/McDoris-backend.postman_collection.json` (87 requests with built-in checks, in 10 folders).

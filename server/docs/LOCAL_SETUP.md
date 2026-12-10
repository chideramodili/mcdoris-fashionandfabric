# Running and testing the backend on your computer

You need: **Node.js 20 or newer**, and a **MongoDB** database (free options below). About 15 minutes.

## 1. Get a database
Pick one:
- **MongoDB Atlas (easiest, free):** create a free cluster at mongodb.com/atlas, create a database user, under "Network Access" allow your IP, then click Connect > Drivers and copy the connection string. Add a database name, e.g. `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/mcdoris`.
- **On your computer:** install MongoDB Community Server and use `mongodb://127.0.0.1:27017/mcdoris`.

## 2. Set up the project
```
npm install
cp .env.example .env.local
```
Open `.env.local` and set:
- `MONGODB_URI` = your connection string.
- `SESSION_SECRET` = a long random value. Make one with: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
- `APP_URL=http://localhost:3000`
- `CRON_SECRET` = any 16+ characters (needed only for the "Scheduled jobs" folder).
- Set `TRANSLATION_PROVIDER=mock` to try the "Suggest Spanish" requests (it just tags the text with [ES]). Real Spanish drafts need `TRANSLATION_PROVIDER=deepl` and a `DEEPL_API_KEY` (a free DeepL API account is enough to start).
- Leave `PAYMENT_PROVIDER=mock`, `EMAIL_PROVIDER=console`, `MESSAGING_PROVIDER=console`. Emails and texts then print in the terminal instead of being sent, and payments are pretend.

## 3. Create the owner account and start
```
OWNER_EMAIL=you@example.com OWNER_PASSWORD='a-long-password-here' npm run seed:owner
npm run dev
```
Open http://localhost:3000/api/v1/health: you should see `{"status":"ok"...}`.

## 4. Postman
For a guided tour of what to click and what you should see, read `docs/POSTMAN_WALKTHROUGH.md`.

1. In Postman: Import > choose `docs/postman/McDoris-backend.postman_collection.json`.
2. Open the collection > **Variables** tab. Fill in the "current value" of `ownerEmail`, `ownerPassword` (the ones from step 3) and `cronSecret`. Leave the others. Save.
3. Use **Run collection** (Runner), keep the folder order, and press Run. Or click requests one by one, starting with `1. Setup`.
4. Postman keeps cookies by itself (sign-ins and the cart). If you ever see `CSRF_FAILED`, run "Get CSRF token" again.

Everything in the collection has a green/red check. All green = the main flows work against a real database: sign-in, catalogue, cart, coupon, checkout, pretend payment, order emails, loyalty points, bookings (including the double-booking refusal), content, reviews, admin order handling and the security checks.

### What you will see in the terminal
Every email is printed there (with its links), for example the order confirmation or the "confirm your email" message. For the optional "Verify email" request: register, copy the `token=` value from the verification link printed in the terminal, paste it into the `verifyToken` variable, then send that request. Customers can use the shop without verifying; verification only matters for linking old guest orders to the account.

### Things that are expected
- In folder 15, "Admin page with a customer-only session" may return 200 because Postman still holds the admin cookie. Delete cookies (Cookies link under Send) and run it again to see 401.
- If a run stops half way, the next run uses new test names automatically, so you do not need to clean the database.
- Test data (a "Test Ankara" product, orders, a booking) stays in the database. Use a separate database for testing, not the live one.

## 5. Real services later
- **Clover:** set `PAYMENT_PROVIDER=clover` and the four Clover values (see README). The "Pretend to pay" requests then stop working; pay in Clover's sandbox page instead, and check that the order turns paid.
- **Email:** `EMAIL_PROVIDER=resend` (README).
- **Texts and WhatsApp:** docs/MESSAGING.md.

## 6. If something fails
| You see | Likely cause |
|---|---|
| `Invalid environment configuration` | A value in `.env.local` is missing or too short (the message names it). |
| `CSRF_FAILED` | Run "Get CSRF token" again; make sure Postman cookies are on. |
| `UNAUTHENTICATED` on admin requests | Run "Admin login" again (sessions last 8 hours). |
| `INVALID_CREDENTIALS` on admin login | `ownerEmail`/`ownerPassword` in the collection do not match the seed command. |
| 429 | Too many attempts; wait 15 minutes or use a fresh database. |
| 500 with `MongooseServerSelectionError` in the terminal | The database address is wrong or your IP is not allowed in Atlas. |

## Live USPS prices (optional)

In `.env`: `SHIPPING_PROVIDER=mock` gives fake prices for testing. For real prices use `SHIPPING_PROVIDER=usps` with `USPS_CLIENT_ID` and `USPS_CLIENT_SECRET` from the client's USPS developer account (developers.usps.com). Then turn on `shipping.live.enabled` in the admin shipping settings and set the real origin ZIP and package size.

## Starting services (consultancy)

`npm run seed:services` adds the consultancy and WhatsApp measurement services with the client's prices. Run it once after the owner account is created (it needs `MONGODB_URI`). Running it again changes nothing.

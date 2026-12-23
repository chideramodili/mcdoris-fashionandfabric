# McDoris API reference: what to send

Generated from the backend's own validation rules, so these field lists match what the server really accepts. Working example bodies for most of these are in the Postman collection (`docs/postman/`). Response shapes and the business rules are in `API_CONTRACT.md`.

## How to read this

- **Base URL:** `{APP_URL}/api/v1`. Everything is JSON (`Content-Type: application/json`).
- **Required = yes** means the server rejects the request without it. Unknown extra fields are **rejected** (422) on every endpoint marked *strict*, so send only the fields listed.
- **Money** is always whole US cents (`2500` = $25.00). Never send totals: the server works out price, shipping, tax and discounts itself.
- **Writes need CSRF:** every POST/PATCH/PUT/DELETE from a browser must send header `X-CSRF-Token` with the value of the `md_csrf` cookie (call `GET /api/v1/auth/csrf` once first; the Postman collection does this for you). Send requests with cookies included (`credentials: "include"`).
- **Errors** come back as `{ "error": { "code": "…", "message": "…", "fields": { "fieldName": "what is wrong" } } }`. Show `fields` next to the matching form inputs. Validation failures are HTTP 422.
- **Translated text** (names, descriptions) is an object `{ "en": "…", "es": "…" }`; `en` is required, `es` optional.

## Forms the frontend must build (plain-language summary)

**Register:** name, email, password (min 10 characters), optional phone, language (`en`/`es`), marketing consent checkbox (default off). Do not send any other field.

**Checkout** (`POST /checkout/orders`; use `POST /checkout/quote` first to show totals):
1. Contact: email (required), phone (optional).
2. Shipping address: name, line 1, line 2 (optional), city, state, ZIP, country (2-letter code). For `US` the state must be the 2-letter code (e.g. `MD`) and the ZIP must be valid. Not needed when the chosen rate is `"pickup"`.
3. Shipping method: get the choices from `POST /checkout/shipping-rates`, then send the chosen rate's `id` as `shippingRateId`.
4. Optional: order notes (max 500), billing address (same shape), points to redeem (`redeemPoints`).
5. Checkboxes: **accept terms (required, must be true)**, marketing emails, text-message updates (`smsOptIn`), WhatsApp updates (`whatsappOptIn`). If either text or WhatsApp is ticked, a valid phone number is required.
6. The response contains `payment.redirectUrl`: send the customer there to pay.

**Add to cart:** `{ productId, variantId?, quantity }`. Never send prices.

**Coupons and points:** apply a coupon with `POST /cart/coupon { code }` (remove with `DELETE`). There is no separate points endpoint: send `redeemPoints` with the quote and the order.

**Booking** (`POST /bookings`): service slug, chosen start time (take it from `GET /services/:slug/availability`, send back exactly as given), customer name, email, phone, optional notes, **accept booking terms (required)**, optional text/WhatsApp opt-ins (these need a valid phone). The response includes a private `manageToken`; the customer's emailed link uses it to view or cancel.

**Review** (`POST /products/:slug/reviews`, customer signed in): rating 1 to 5, optional title (max 100) and text. Plain text only: HTML is rejected. Reviews wait for approval.

**Contact form** (`POST /contact`): name, email, message, plus optional phone and subject. The `website` field is a hidden spam trap: put an invisible input with that name in the form and send it empty. Real people never fill it in.

**Newsletter sign-up** (`POST /newsletter/subscribe`): just an email (plus language and an optional `source` such as `footer`, and the same hidden `website` trap field). Show the form only when `GET /settings/public` says `newsletter.enabled`. After submitting, always show "Check your email to confirm": the server answers the same for everyone. The emailed link opens your page `/newsletter/confirm?token=...`, which calls `POST /newsletter/confirm {token}` and shows the welcome code if one comes back.

**Blog:** `GET /posts` (list) and `GET /posts/:slug` (one post; `body` is Markdown, render it safely).

**Admin home, reports and audit log** (query strings, no body): `GET /admin/dashboard`; `GET /admin/reports/sales?from=2026-12-01&to=2026-12-31&group=day|week|month`; `GET /admin/reports/products?from=&to=&limit=`; `GET /admin/reports/orders?from=&to=` (CSV download); `GET /admin/audit?actor=&action=&entity=&entityId=&from=&to=&page=&limit=`. Dates are `YYYY-MM-DD` in the shop's time. The dashboard hides money figures from staff who are not owner or manager (they come back as `null`: do not draw those cards). Details in `API_CONTRACT.md` section 9i.

**Admin: product import** (`POST /admin/products/import`, body `{csv, dryRun?, onExisting?}`): read the chosen file with `await file.text()` and send the text. Always run it first as a dry run (the default), show the `issues` table (row, column, message) and the `plan` (create / update / skip per product), and only enable the real import (`dryRun:false`) when `ok` is true. The template button calls `GET /admin/products/import/template`. Full column rules are in `API_CONTRACT.md` section 9j.

**Admin: Spanish suggestions:** show a "Needs Spanish" page from `GET /admin/translations/missing` (counts, then `?type=products|categories|content`). The "Suggest Spanish" button sends English texts to `POST /admin/translate {items:[{key,text}]}` and puts the returned drafts into the Spanish boxes, clearly marked as drafts. Nothing is saved until the staff member presses Save, and saving must send both `en` and `es` of the text object. Hide the button when `suggestionsEnabled` is false.

**Admin login with two steps:** `POST /admin/auth/login` can now return `{twoFactorRequired:true, challenge}` instead of `{user}`. Then show a code screen and call `POST /admin/auth/2fa {challenge, code}` (or `{challenge, recoveryCode}`). Setup screen: `POST /admin/2fa/setup {password}` returns `otpauthUrl` (draw it as a QR code in the browser) and `secret`; `POST /admin/2fa/enable {code}` returns 8 recovery codes that are shown only once. Full flow in `API_CONTRACT.md` section 9l.


## Endpoints that take a body or query

### `PATCH / DELETE` /account/addresses/:id
*Who can call it:* Customer signed in

**Body** (`addressUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `label` | string (max 40 chars) | no |  |
| `name` | string (min 1 chars, max 120 chars) | no |  |
| `phone` | string (max 30 chars) | no |  |
| `line1` | string (min 1 chars, max 120 chars) | no |  |
| `line2` | string (max 120 chars) | no |  |
| `city` | string (min 1 chars, max 80 chars) | no |  |
| `state` | string (min 1 chars, max 40 chars) | no |  |
| `postalCode` | string (min 1 chars, max 20 chars) | no |  |
| `country` | string (min 2 chars, max 2 chars) | no |  |
| `isDefault` | boolean | no |  |

### `GET / POST` /account/addresses
*Who can call it:* Customer signed in

**Body** (`addressCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `label` | string (max 40 chars) | no |  |
| `name` | string (min 1 chars, max 120 chars) | **yes** |  |
| `phone` | string (max 30 chars) | no |  |
| `line1` | string (min 1 chars, max 120 chars) | **yes** |  |
| `line2` | string (max 120 chars) | no |  |
| `city` | string (min 1 chars, max 80 chars) | **yes** |  |
| `state` | string (min 1 chars, max 40 chars) | **yes** |  |
| `postalCode` | string (min 1 chars, max 20 chars) | **yes** |  |
| `country` | string (min 2 chars, max 2 chars) | **yes** |  |
| `isDefault` | boolean | no |  |

### `POST` /account/change-password
*Who can call it:* Customer signed in

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `currentPassword` | string (min 1 chars, max 128 chars) | **yes** |  |
| `newPassword` | string (min 10 chars, max 128 chars) | **yes** |  |

### `GET / PATCH` /account/profile
*Who can call it:* Customer signed in

**Body** (`profileUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `name` | string (min 1 chars, max 120 chars) | no |  |
| `phone` | string (max 30 chars) or null | no |  |
| `language` | one of: `en`, `es` | no |  |
| `marketingConsent` | boolean | no |  |

### `GET / POST` /account/wishlist
*Who can call it:* Customer signed in

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `productId` | string | **yes** |  |

### `POST` /admin/2fa/disable
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `password` | string (min 1 chars, max 128 chars) | **yes** |  |
| `code` | string (pattern `^\d{6}$`) | no |  |
| `recoveryCode` | string (min 8 chars, max 20 chars) | no |  |

**Body** (`secondFactor`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `code` | string (pattern `^\d{6}$`) | no |  |
| `recoveryCode` | string (min 8 chars, max 20 chars) | no |  |

### `POST` /admin/2fa/enable
*Who can call it:* Staff sign-in (role-checked)

**Body** (`codeOnly`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `code` | string (pattern `^\d{6}$`) | **yes** |  |

### `POST` /admin/2fa/recovery-codes
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `password` | string (min 1 chars, max 128 chars) | **yes** |  |
| `code` | string (pattern `^\d{6}$`) | **yes** |  |

**Body** (`codeOnly`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `code` | string (pattern `^\d{6}$`) | **yes** |  |

### `POST` /admin/auth/2fa
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `challenge` | string (min 20 chars, max 500 chars) | **yes** |  |
| `code` | string (pattern `^\d{6}$`) | no |  |
| `recoveryCode` | string (min 8 chars, max 20 chars) | no |  |

**Body** (`secondFactor`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `code` | string (pattern `^\d{6}$`) | no |  |
| `recoveryCode` | string (min 8 chars, max 20 chars) | no |  |

### `POST` /admin/auth/change-password
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`)

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `currentPassword` | string (min 1 chars, max 128 chars) | **yes** |  |
| `newPassword` | string (min 12 chars, max 128 chars) | **yes** |  |

### `POST` /admin/auth/login
*Who can call it:* Staff sign-in (role-checked)

| Field | Type / limits |
|---|---|
| `email` | string (email), required |
| `password` | string, required |

### `GET / PATCH` /admin/bookings/:number
*Who can call it:* Staff sign-in (role-checked)

**Body** (`staffBookingUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `status` | one of: `confirmed`, `cancelled`, `completed`, `no_show` | **yes** |  |
| `note` | string (max 300 chars) | no |  |
| `notifyCustomer` | boolean | no | `true` |

### `GET / POST` /admin/bookings
*Who can call it:* Staff sign-in (role-checked)

**Body** (`staffBookingCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `serviceSlug` | string (max 80 chars) | **yes** |  |
| `start` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) | **yes** |  |
| `customer` | object | **yes** |  |
| `customer.name` | string (min 1 chars, max 120 chars) | **yes** |  |
| `customer.email` | email string | **yes** |  |
| `customer.phone` | string (min 7 chars, max 30 chars, pattern `^[0-9+()\-.\s]+$`) | **yes** |  |
| `notes` | string (max 500 chars) | no |  |
| `status` | one of: `pending`, `confirmed` | no | `"confirmed"` |
| `notifyCustomer` | boolean | no | `true` |
| `smsOptIn` | boolean | no | `false` |
| `whatsappOptIn` | boolean | no | `false` |

### `GET / PATCH / DELETE` /admin/campaigns/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`campaignUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `subject` | object | no |  |
| `subject.en` | string (max 200 chars) | no |  |
| `subject.es` | string (max 200 chars) | no |  |
| `body` | object | no |  |
| `body.en` | string (max 60000 chars) | no |  |
| `body.es` | string (max 60000 chars) | no |  |

### `POST` /admin/campaigns/:id/test
*Who can call it:* Staff sign-in (role-checked)

**Body** (`campaignTest`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `email` | email string | no |  |
| `language` | one of: `en`, `es` | no | `"en"` |

### `GET / POST` /admin/campaigns
*Who can call it:* Staff sign-in (role-checked)

**Body** (`campaignCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `subject` | object | **yes** |  |
| `subject.en` | string (max 200 chars) | no |  |
| `subject.es` | string (max 200 chars) | no |  |
| `body` | object | **yes** |  |
| `body.en` | string (max 60000 chars) | no |  |
| `body.es` | string (max 60000 chars) | no |  |

### `PATCH / DELETE` /admin/categories/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`categoryUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `slug` | string (max 80 chars, pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`) | no |  |
| `name` | object | no |  |
| `name.en` | string (min 1 chars, max 120 chars) | **yes** |  |
| `name.es` | string (max 120 chars) | no |  |
| `description` | object | no |  |
| `description.en` | string (max 1000 chars) | no |  |
| `description.es` | string (max 1000 chars) | no |  |
| `parent` | string or null | no |  |
| `image` | string (max 1000 chars) or null | no |  |
| `sortOrder` | integer (min -10000, max 10000) | no |  |
| `active` | boolean | no |  |
| `showOnHome` | boolean | no |  |

### `GET / POST` /admin/categories
*Who can call it:* Staff sign-in (role-checked)

**Body** (`categoryCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `slug` | string (max 80 chars, pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`) | no |  |
| `name` | object | **yes** |  |
| `name.en` | string (min 1 chars, max 120 chars) | **yes** |  |
| `name.es` | string (max 120 chars) | no |  |
| `description` | object | no |  |
| `description.en` | string (max 1000 chars) | no |  |
| `description.es` | string (max 1000 chars) | no |  |
| `parent` | string or null | no |  |
| `image` | string (max 1000 chars) or null | no |  |
| `sortOrder` | integer (min -10000, max 10000) | no |  |
| `active` | boolean | no |  |
| `showOnHome` | boolean | no |  |

### `POST` /admin/clover/link
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `productId` | string | **yes** |  |
| `itemId` | string (min 1 chars, max 60 chars) or null | **yes** |  |

### `GET / PATCH` /admin/clover
*Who can call it:* Staff sign-in (role-checked)

**Body** (`patch`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `enabled` | boolean | **yes** |  |

### `POST` /admin/clover/sync
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `dryRun` | boolean | no | `false` |

### `PATCH / DELETE` /admin/content/:kind/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`contentUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `data` | object (same shape as shippingAddress) | no |  |
| `active` | boolean | no |  |
| `sortOrder` | integer (min -10000, max 10000) | no |  |
| `startsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `endsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |

### `GET / POST` /admin/content/:kind
*Who can call it:* Staff sign-in (role-checked)

**Body** (`contentCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `key` | string (max 80 chars, pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`) | no |  |
| `data` | object (same shape as shippingAddress) | **yes** |  |
| `active` | boolean | no | `true` |
| `sortOrder` | integer (min -10000, max 10000) | no | `0` |
| `startsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `endsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |

### `GET / PATCH / DELETE` /admin/coupons/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`couponUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `description` | string (max 200 chars) | no |  |
| `percentOff` | integer (min 1, max 100) | no |  |
| `amountOffCents` | integer (min 1, max 10000000) | no |  |
| `maxDiscountCents` | integer (min 1, max 10000000) or null | no |  |
| `minSubtotalCents` | integer (min 0, max 10000000) | no |  |
| `startsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `endsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `maxUses` | integer (min 1, max 1000000) or null | no |  |
| `perCustomerLimit` | integer (min 1, max 1000) or null | no |  |
| `active` | boolean | no |  |

### `GET / POST` /admin/coupons
*Who can call it:* Staff sign-in (role-checked)

**Body** (`couponCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `code` | string (pattern `^[A-Za-z0-9_-]{3,30}$`) | **yes** |  |
| `description` | string (max 200 chars) | no |  |
| `type` | one of: `percent`, `fixed`, `free_shipping` | **yes** |  |
| `percentOff` | integer (min 1, max 100) | no |  |
| `amountOffCents` | integer (min 1, max 10000000) | no |  |
| `maxDiscountCents` | integer (min 1, max 10000000) or null | no |  |
| `minSubtotalCents` | integer (min 0, max 10000000) | no | `0` |
| `startsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `endsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `maxUses` | integer (min 1, max 1000000) or null | no |  |
| `perCustomerLimit` | integer (min 1, max 1000) or null | no |  |
| `active` | boolean | no | `true` |

### `POST` /admin/loyalty/adjust
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `email` | email string | **yes** |  |
| `points` | integer (min -9007199254740991, max 9007199254740991) | **yes** |  |
| `note` | string (min 3 chars, max 300 chars) | **yes** |  |

### `POST` /admin/media/import-old-images
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `urls` | list of string (max 500 chars) (min 1 items, max 10 items) | **yes** |  |

### `PATCH` /admin/messages/:id
*Who can call it:* Staff sign-in (role-checked)

| Field | Type / limits |
|---|---|
| `handled` | boolean, required (true = mark handled, false = reopen) |

### `POST` /admin/orders/:number/fulfilment
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `status` | one of: `unfulfilled`, `packed`, `shipped`, `delivered`, `ready_for_pickup` | **yes** |  |
| `tracking` | object | no |  |
| `tracking.carrier` | string (max 40 chars) | no |  |
| `tracking.number` | string (min 1 chars, max 60 chars) | **yes** |  |
| `tracking.url` | string (max 1000 chars) | no |  |

### `POST` /admin/orders/:number/mark-paid
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `reference` | string (max 80 chars) | no |  |
| `note` | string (max 300 chars) | no |  |

### `POST` /admin/orders/:number/notes
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `text` | string (min 1 chars, max 1000 chars) | **yes** |  |

### `POST` /admin/orders/:number/refund
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `amountCents` | integer (max 100000000, > 0) | **yes** |  |
| `note` | string (min 3 chars, max 300 chars) | **yes** |  |
| `restock` | boolean | no | `false` |

### `POST` /admin/orders/:number/resend-email
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `type` | one of: `confirmation`, `shipped` | **yes** |  |

### `GET / POST` /admin/orders/:number/restock
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `items` | list of object (min 1 items, max 50 items) | **yes** |  |
| `items[].product` | string (pattern `^[a-f0-9]{24}$`) | **yes** |  |
| `items[].variantId` | string (pattern `^[a-f0-9]{24}$`) or null | no | `null` |
| `items[].quantity` | number (max 1000000, > 0) | **yes** |  |
| `note` | string (min 3 chars, max 300 chars) | **yes** |  |

### `POST` /admin/products/:id/duplicate
*Who can call it:* Staff sign-in (role-checked)

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `name` | object | **yes** |  |
| `name.en` | string (min 1 chars, max 200 chars) | **yes** |  |
| `name.es` | string (max 200 chars) | no |  |
| `code` | string (min 1 chars, max 40 chars) | no |  |
| `image` | string (max 1000 chars) | no |  |
| `stock` | number (min 0, max 1000000) | no | `0` |

### `GET / PATCH / DELETE` /admin/products/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`productUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `slug` | string (max 80 chars, pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`) | no |  |
| `code` | string (min 1 chars, max 40 chars) or null | no |  |
| `name` | object | no |  |
| `name.en` | string (min 1 chars, max 200 chars) | **yes** |  |
| `name.es` | string (max 200 chars) | no |  |
| `description` | object | no |  |
| `description.en` | string (max 5000 chars) | no |  |
| `description.es` | string (max 5000 chars) | no |  |
| `category` | string | no |  |
| `status` | one of: `draft`, `published`, `archived` | no |  |
| `images` | list of object (max 12 items) | no |  |
| `images[].url` | string (max 1000 chars) | **yes** |  |
| `images[].alt` | object | no |  |
| `images[].alt.en` | string (max 200 chars) | no |  |
| `images[].alt.es` | string (max 200 chars) | no |  |
| `images[].width` | integer (max 10000, > 0) | no |  |
| `images[].height` | integer (max 10000, > 0) | no |  |
| `soldBy` | one of: `yard`, `set`, `unit`, `roll`, `piece` | no |  |
| `unitLabel` | object | no |  |
| `unitLabel.en` | string (max 60 chars) | no |  |
| `unitLabel.es` | string (max 60 chars) | no |  |
| `priceCents` | integer (min 0, max 100000000) | no |  |
| `compareAtPriceCents` | integer (min 0, max 100000000) or null | no |  |
| `discountPercent` | number (min 0, max 100) or null | no |  |
| `minQuantity` | number (max 10000, > 0) | no |  |
| `quantityStep` | number (max 10000, > 0) | no |  |
| `options` | list of object (max 4 items) | no |  |
| `options[].name` | string (min 1 chars, max 40 chars) | **yes** |  |
| `options[].values` | list of string (min 1 chars, max 40 chars) (min 1 items, max 100 items) | **yes** |  |
| `variants` | list of object (max 200 items) | no |  |
| `variants[].options` | object | **yes** |  |
| `variants[].priceCents` | integer (min 0, max 100000000) | no |  |
| `variants[].stock` | number (min 0, max 1000000) | **yes** |  |
| `variants[].image` | string (max 1000 chars) | no |  |
| `trackStock` | boolean | no |  |
| `stock` | number (min 0, max 1000000) | no |  |
| `lowStockThreshold` | number (min 0, max 100000) | no |  |
| `stockMode` | one of: `ready_stock`, `preorder`, `made_to_order` | no |  |
| `leadTimeDays` | integer (min 0, max 365) or null | no |  |
| `badges` | list of one of: `hot`, `bestseller`, `on_sale`, `new`, `deal_of_day`, `top_viewed` (max 6 items) | no |  |
| `brand` | string (max 80 chars) or null | no |  |
| `saleEndsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `weightOunces` | number (min 0, max 100000) or null | no |  |
| `dimensionsInches` | object or null | no |  |
| `dimensionsInches.length` | number (min 0, max 1000) | **yes** |  |
| `dimensionsInches.width` | number (min 0, max 1000) | **yes** |  |
| `dimensionsInches.height` | number (min 0, max 1000) | **yes** |  |
| `seo` | object | no |  |
| `seo.title` | object | no |  |
| `seo.title.en` | string (max 120 chars) | no |  |
| `seo.title.es` | string (max 120 chars) | no |  |
| `seo.description` | object | no |  |
| `seo.description.en` | string (max 300 chars) | no |  |
| `seo.description.es` | string (max 300 chars) | no |  |

### `POST` /admin/products/import
*Who can call it:* Staff sign-in (role-checked)

**Body** (`importSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `csv` | string (min 1 chars, max 1500000 chars) | **yes** |  |
| `dryRun` | boolean | no | `true` |
| `onExisting` | one of: `skip`, `update` | no | `"skip"` |

### `GET / POST` /admin/products
*Who can call it:* Staff sign-in (role-checked)

**Body** (`productCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `slug` | string (max 80 chars, pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`) | no |  |
| `code` | string (min 1 chars, max 40 chars) or null | no |  |
| `name` | object | **yes** |  |
| `name.en` | string (min 1 chars, max 200 chars) | **yes** |  |
| `name.es` | string (max 200 chars) | no |  |
| `description` | object | no |  |
| `description.en` | string (max 5000 chars) | no |  |
| `description.es` | string (max 5000 chars) | no |  |
| `category` | string | **yes** |  |
| `status` | one of: `draft`, `published`, `archived` | no |  |
| `images` | list of object (max 12 items) | no |  |
| `images[].url` | string (max 1000 chars) | **yes** |  |
| `images[].alt` | object | no |  |
| `images[].alt.en` | string (max 200 chars) | no |  |
| `images[].alt.es` | string (max 200 chars) | no |  |
| `images[].width` | integer (max 10000, > 0) | no |  |
| `images[].height` | integer (max 10000, > 0) | no |  |
| `soldBy` | one of: `yard`, `set`, `unit`, `roll`, `piece` | no |  |
| `unitLabel` | object | no |  |
| `unitLabel.en` | string (max 60 chars) | no |  |
| `unitLabel.es` | string (max 60 chars) | no |  |
| `priceCents` | integer (min 0, max 100000000) | **yes** |  |
| `compareAtPriceCents` | integer (min 0, max 100000000) or null | no |  |
| `discountPercent` | number (min 0, max 100) or null | no |  |
| `minQuantity` | number (max 10000, > 0) | no |  |
| `quantityStep` | number (max 10000, > 0) | no |  |
| `options` | list of object (max 4 items) | no |  |
| `options[].name` | string (min 1 chars, max 40 chars) | **yes** |  |
| `options[].values` | list of string (min 1 chars, max 40 chars) (min 1 items, max 100 items) | **yes** |  |
| `variants` | list of object (max 200 items) | no |  |
| `variants[].options` | object | **yes** |  |
| `variants[].priceCents` | integer (min 0, max 100000000) | no |  |
| `variants[].stock` | number (min 0, max 1000000) | **yes** |  |
| `variants[].image` | string (max 1000 chars) | no |  |
| `trackStock` | boolean | no |  |
| `stock` | number (min 0, max 1000000) | no |  |
| `lowStockThreshold` | number (min 0, max 100000) | no |  |
| `stockMode` | one of: `ready_stock`, `preorder`, `made_to_order` | no |  |
| `leadTimeDays` | integer (min 0, max 365) or null | no |  |
| `badges` | list of one of: `hot`, `bestseller`, `on_sale`, `new`, `deal_of_day`, `top_viewed` (max 6 items) | no |  |
| `brand` | string (max 80 chars) or null | no |  |
| `saleEndsAt` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) or null | no |  |
| `weightOunces` | number (min 0, max 100000) or null | no |  |
| `dimensionsInches` | object or null | no |  |
| `dimensionsInches.length` | number (min 0, max 1000) | **yes** |  |
| `dimensionsInches.width` | number (min 0, max 1000) | **yes** |  |
| `dimensionsInches.height` | number (min 0, max 1000) | **yes** |  |
| `seo` | object | no |  |
| `seo.title` | object | no |  |
| `seo.title.en` | string (max 120 chars) | no |  |
| `seo.title.es` | string (max 120 chars) | no |  |
| `seo.description` | object | no |  |
| `seo.description.en` | string (max 300 chars) | no |  |
| `seo.description.es` | string (max 300 chars) | no |  |

### `GET` /admin/reports/sales
*Who can call it:* Staff sign-in (role-checked)

### `PATCH / DELETE` /admin/reviews/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`reviewModerate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `status` | one of: `approved`, `rejected`, `pending` | **yes** |  |
| `shopReply` | string (max 1000 chars) or null | no |  |

### `PATCH` /admin/services/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`serviceUpdate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `name` | object | no |  |
| `name.en` | string (min 1 chars, max 120 chars) | **yes** |  |
| `name.es` | string (max 120 chars) | no |  |
| `description` | object | no |  |
| `description.en` | string (max 2000 chars) | no |  |
| `description.es` | string (max 2000 chars) | no |  |
| `image` | string (max 1000 chars) or null | no |  |
| `durationMinutes` | integer (min 5, max 600) | no |  |
| `bufferMinutes` | integer (min 0, max 240) | no |  |
| `priceCents` | integer (min 0, max 100000000) or null | no |  |
| `capacity` | integer (min 1, max 20) | no |  |
| `active` | boolean | no |  |
| `sortOrder` | integer (min -1000, max 1000) | no |  |

### `GET / POST` /admin/services
*Who can call it:* Staff sign-in (role-checked)

**Body** (`serviceCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `slug` | string (max 80 chars, pattern `^[a-z0-9]+(?:-[a-z0-9]+)*$`) | **yes** |  |
| `name` | object | **yes** |  |
| `name.en` | string (min 1 chars, max 120 chars) | **yes** |  |
| `name.es` | string (max 120 chars) | no |  |
| `description` | object | no | `{}` |
| `description.en` | string (max 2000 chars) | no |  |
| `description.es` | string (max 2000 chars) | no |  |
| `image` | string (max 1000 chars) or null | no |  |
| `durationMinutes` | integer (min 5, max 600) | **yes** |  |
| `bufferMinutes` | integer (min 0, max 240) | no | `0` |
| `priceCents` | integer (min 0, max 100000000) or null | no |  |
| `capacity` | integer (min 1, max 20) | no | `1` |
| `active` | boolean | no | `true` |
| `sortOrder` | integer (min -1000, max 1000) | no | `0` |

### `GET / PATCH` /admin/settings
*Who can call it:* Staff sign-in (role-checked)

**Body** (`patchSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `store` | object | no |  |
| `store.name` | string (max 120 chars) | **yes** |  |
| `store.tagline` | string (max 200 chars) | **yes** |  |
| `store.address` | object | **yes** |  |
| `store.address.line1` | string (max 120 chars) | **yes** |  |
| `store.address.city` | string (max 80 chars) | **yes** |  |
| `store.address.state` | string (max 40 chars) | **yes** |  |
| `store.address.postalCode` | string (max 20 chars) | **yes** |  |
| `store.address.country` | string (min 2 chars, max 2 chars) | **yes** |  |
| `store.phones` | list of string (max 30 chars) (max 5 items) | **yes** |  |
| `store.whatsapp` | string (max 30 chars) | **yes** |  |
| `store.email` | email string (max 254 chars) | **yes** |  |
| `store.notificationEmail` | email string (max 254 chars) | **yes** |  |
| `store.alertEmails` | list of string (max 254 chars) (max 5 items) | no | `[]` |
| `store.alertPhones` | list of string (max 30 chars) (max 5 items) | no | `[]` |
| `store.hours` | list of object (max 10 items) | **yes** |  |
| `store.hours[].days` | string (max 40 chars) | **yes** |  |
| `store.hours[].hours` | string (max 40 chars) | **yes** |  |
| `store.social` | object | **yes** |  |
| `store.social.facebook` | string (max 300 chars) | **yes** |  |
| `store.social.instagram` | string (max 300 chars) | **yes** |  |
| `store.social.youtube` | string (max 300 chars) | **yes** |  |
| `shipping` | object | no |  |
| `shipping.confirmedByClient` | boolean | **yes** |  |
| `shipping.defaultItemWeightOunces` | number (max 10000, > 0) | **yes** |  |
| `shipping.handlingCents` | integer (min 0, max 10000000) | **yes** |  |
| `shipping.freeShippingOverCents` | integer (min 0, max 10000000) or null | **yes** |  |
| `shipping.freeShippingZoneIds` | list of string (max 20 items) | **yes** |  |
| `shipping.zones` | list of object (min 1 items, max 20 items) | **yes** |  |
| `shipping.zones[].id` | string (pattern `^[a-z0-9-]{1,30}$`) | **yes** |  |
| `shipping.zones[].name` | string (max 60 chars) | **yes** |  |
| `shipping.zones[].countries` | list of string (pattern `^([A-Z]{2}|\*)$`) (min 1 items, max 250 items) | **yes** |  |
| `shipping.zones[].brackets` | list of object (min 1 items, max 20 items) | **yes** |  |
| `shipping.zones[].brackets[].upToOunces` | number (max 100000, > 0) | **yes** |  |
| `shipping.zones[].brackets[].priceCents` | integer (min 0, max 10000000) | **yes** |  |
| `shipping.zones[].estimatedDays` | string (max 40 chars) | **yes** |  |
| `shipping.pickup` | object | **yes** |  |
| `shipping.pickup.enabled` | boolean | **yes** |  |
| `shipping.pickup.label` | string (max 120 chars) | **yes** |  |
| `shipping.live` | object | **yes** |  |
| `shipping.live.enabled` | boolean | **yes** |  |
| `shipping.live.originPostalCode` | string (pattern `^\d{5}$`) | **yes** |  |
| `shipping.live.package` | object | **yes** |  |
| `shipping.live.package.lengthIn` | number (max 108, > 0) | **yes** |  |
| `shipping.live.package.widthIn` | number (max 108, > 0) | **yes** |  |
| `shipping.live.package.heightIn` | number (max 108, > 0) | **yes** |  |
| `shipping.live.services` | list of object (min 1 items, max 4 items) | **yes** |  |
| `shipping.live.services[].mailClass` | one of: `USPS_GROUND_ADVANTAGE`, `PRIORITY_MAIL` | **yes** |  |
| `shipping.live.services[].label` | string (max 60 chars) | **yes** |  |
| `shipping.live.services[].estimatedDays` | string (max 40 chars) | **yes** |  |
| `shipping.live.markupCents` | integer (min 0, max 10000000) | **yes** |  |
| `tax` | object | no |  |
| `tax.enabled` | boolean | **yes** |  |
| `tax.label` | string (max 40 chars) | **yes** |  |
| `tax.rateBasisPoints` | integer (min 0, max 3000) | **yes** |  |
| `tax.states` | list of string (pattern `^[A-Z]{2}$`) (max 60 items) | **yes** |  |
| `tax.taxShipping` | boolean | **yes** |  |
| `loyalty` | object | no |  |
| `loyalty.enabled` | boolean | **yes** |  |
| `loyalty.confirmedByClient` | boolean | **yes** |  |
| `loyalty.pointsPerDollar` | integer (min 0, max 100) | **yes** |  |
| `loyalty.centsPerPoint` | integer (min 1, max 100) | **yes** |  |
| `loyalty.minRedeemPoints` | integer (min 0, max 1000000) | **yes** |  |
| `loyalty.maxRedeemPercent` | integer (min 0, max 100) | **yes** |  |
| `booking` | object | no |  |
| `booking.enabled` | boolean | **yes** |  |
| `booking.confirmedByClient` | boolean | **yes** |  |
| `booking.timezone` | string (min 3 chars, max 60 chars) | **yes** |  |
| `booking.slotMinutes` | integer (min 5, max 240) | **yes** |  |
| `booking.leadHours` | integer (min 0, max 720) | **yes** |  |
| `booking.maxDaysAhead` | integer (min 1, max 365) | **yes** |  |
| `booking.cancelHoursBefore` | integer (min 0, max 720) | **yes** |  |
| `booking.autoConfirm` | boolean | **yes** |  |
| `booking.hours` | list of object (max 7 items) | **yes** |  |
| `booking.hours[].day` | integer (min 0, max 6) | **yes** |  |
| `booking.hours[].open` | string (pattern `^([01]\d|2[0-3]):[0-5]\d$`) or null | **yes** |  |
| `booking.hours[].close` | string (pattern `^([01]\d|2[0-3]):[0-5]\d$`) or null | **yes** |  |
| `booking.closedDates` | list of string (pattern `^\d{4}-\d{2}-\d{2}$`) (max 200 items) | **yes** |  |
| `messaging` | object | no |  |
| `messaging.smsEnabled` | boolean | **yes** |  |
| `messaging.whatsappEnabled` | boolean | **yes** |  |
| `abandonedCart` | object | no |  |
| `abandonedCart.enabled` | boolean | **yes** |  |
| `abandonedCart.confirmedByClient` | boolean | **yes** |  |
| `abandonedCart.delayHours` | integer (min 1, max 72) | **yes** |  |
| `abandonedCart.maxReminders` | integer (min 1, max 2) | **yes** |  |
| `abandonedCart.secondDelayHours` | integer (min 24, max 240) | **yes** |  |
| `abandonedCart.couponCode` | string (max 30 chars) | **yes** |  |
| `newsletter` | object | no |  |
| `newsletter.enabled` | boolean | **yes** |  |
| `newsletter.confirmedByClient` | boolean | **yes** |  |
| `newsletter.welcomeCouponEnabled` | boolean | **yes** |  |
| `newsletter.welcomePercent` | integer (min 1, max 100) | **yes** |  |
| `newsletter.welcomeMinSubtotalCents` | integer (min 0, max 10000000) | **yes** |  |
| `newsletter.welcomeValidDays` | integer (min 1, max 365) | **yes** |  |
| `payments` | object | no |  |
| `payments.zelle` | object | **yes** |  |
| `payments.zelle.enabled` | boolean | **yes** |  |
| `payments.zelle.recipient` | string (max 120 chars) | **yes** |  |
| `payments.zelle.instructions` | string (max 600 chars) | **yes** |  |
| `payments.zelle.holdHours` | integer (min 1, max 168) | **yes** |  |
| `payments.paypal` | object | no | `{"enabled": false}` |
| `payments.paypal.enabled` | boolean | **yes** |  |
| `languages` | list of one of: `en`, `es` (min 1 items) | no |  |

### `PATCH` /admin/staff/:id
*Who can call it:* Staff sign-in (role-checked)

**Body** (`patchSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `name` | string (min 1 chars, max 120 chars) | no |  |
| `role` | one of: `owner`, `manager`, `staff`, `support` | no |  |
| `status` | one of: `active`, `disabled` | no |  |
| `resetPassword` | string (min 12 chars, max 128 chars) | no |  |

### `GET / POST` /admin/staff
*Who can call it:* Staff sign-in (role-checked)

**Body** (`createSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `name` | string (min 1 chars, max 120 chars) | **yes** |  |
| `email` | email string | **yes** |  |
| `role` | one of: `owner`, `manager`, `staff`, `support` | **yes** |  |
| `temporaryPassword` | string (min 12 chars, max 128 chars) | **yes** |  |

### `POST` /admin/translate
*Who can call it:* Staff sign-in (role-checked)

**Body** (`translateSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `items` | list of object (min 1 items, max 20 items) | **yes** |  |
| `items[].key` | string (min 1 chars, max 80 chars) | **yes** |  |
| `items[].text` | string (min 1 chars, max 5000 chars) | **yes** |  |

### `POST` /admin/uploads
*Who can call it:* Staff sign-in (role-checked)

**Body** (`bodySchema`)

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `type` | string | **yes** |  |
| `payload` | object (same shape as shippingAddress) | no |  |

### `POST` /auth/forgot-password
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `email` | email string | **yes** |  |

### `POST` /auth/login
*Who can call it:* Public

| Field | Type / limits |
|---|---|
| `email` | string (email), required |
| `password` | string, required |

### `POST` /auth/register
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `name` | string (min 1 chars, max 120 chars) | **yes** |  |
| `email` | email string | **yes** |  |
| `password` | string (min 10 chars, max 128 chars) | **yes** |  |
| `phone` | string (max 30 chars) | no |  |
| `language` | one of: `en`, `es` | no | `"en"` |
| `marketingConsent` | boolean | no | `false` |

### `POST` /auth/resend-verification
*Who can call it:* Public

| Field | Type / limits |
|---|---|
| `email` | string (email), required |

### `POST` /auth/reset-password
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `token` | string (min 20 chars, max 200 chars) | **yes** |  |
| `newPassword` | string (min 10 chars, max 128 chars) | **yes** |  |

### `POST` /auth/verify-email
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `token` | string (min 20 chars, max 200 chars) | **yes** |  |

### `POST` /bookings/:number/cancel
*Who can call it:* Public

**Body** (`cancelBody`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `token` | string (min 10 chars, max 200 chars) | no |  |

### `POST` /bookings
*Who can call it:* Public

**Body** (`bookingCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `serviceSlug` | string (max 80 chars) | **yes** |  |
| `start` | string (pattern `^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$`, date-time) | **yes** |  |
| `customer` | object | **yes** |  |
| `customer.name` | string (min 1 chars, max 120 chars) | **yes** |  |
| `customer.email` | email string | **yes** |  |
| `customer.phone` | string (min 7 chars, max 30 chars, pattern `^[0-9+()\-.\s]+$`) | **yes** |  |
| `notes` | string (max 500 chars) | no |  |
| `acceptedTerms` | must be `true` | **yes** |  |
| `smsOptIn` | boolean | no | `false` |
| `whatsappOptIn` | boolean | no | `false` |

### `POST / DELETE` /cart/coupon
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `code` | string (min 1 chars, max 30 chars) | **yes** |  |

### `PATCH / DELETE` /cart/items/:itemId
*Who can call it:* Public

**Body** (`patchSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `quantity` | number (max 10000, > 0) | **yes** |  |

### `POST` /cart/items
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `productId` | string | **yes** |  |
| `variantId` | string | no |  |
| `quantity` | number (max 10000, > 0) | **yes** |  |

### `POST` /checkout/orders
*Who can call it:* Public

**Body** (`checkoutOrderSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `contact` | object | **yes** |  |
| `contact.email` | email string | **yes** |  |
| `contact.phone` | string (max 30 chars) | no |  |
| `shippingAddress` | object or null | no |  |
| `shippingAddress.name` | string (min 1 chars, max 120 chars) | **yes** |  |
| `shippingAddress.line1` | string (min 1 chars, max 120 chars) | **yes** |  |
| `shippingAddress.line2` | string (max 120 chars) | no |  |
| `shippingAddress.city` | string (min 1 chars, max 80 chars) | **yes** |  |
| `shippingAddress.state` | string (min 1 chars, max 40 chars) | **yes** |  |
| `shippingAddress.postalCode` | string (min 1 chars, max 20 chars) | **yes** |  |
| `shippingAddress.country` | string (min 2 chars, max 2 chars) | **yes** |  |
| `billingAddress` | object (same shape as shippingAddress) | no |  |
| `shippingRateId` | string (min 1 chars, max 60 chars) | **yes** |  |
| `paymentMethod` | one of: `card`, `paypal`, `zelle` | no | `"card"` |
| `notes` | string (max 500 chars) | no |  |
| `acceptedTerms` | must be `true` | **yes** |  |
| `marketingOptIn` | boolean | no | `false` |
| `smsOptIn` | boolean | no | `false` |
| `whatsappOptIn` | boolean | no | `false` |
| `createAccount` | boolean | no | `false` |
| `redeemPoints` | integer (min 0, max 10000000) | no | `0` |

### `POST` /checkout/quote
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `shippingAddress` | object or null | no |  |
| `shippingAddress.country` | string (min 2 chars, max 2 chars) | **yes** |  |
| `shippingAddress.state` | string (max 40 chars) | no |  |
| `shippingAddress.postalCode` | string (max 20 chars) | no |  |
| `shippingRateId` | string (min 1 chars, max 60 chars) | **yes** |  |
| `redeemPoints` | integer (min 0, max 10000000) | no | `0` |

### `POST` /checkout/shipping-rates
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `shippingAddress` | object | **yes** |  |
| `shippingAddress.country` | string (min 2 chars, max 2 chars) | **yes** |  |
| `shippingAddress.state` | string (max 40 chars) | no |  |
| `shippingAddress.postalCode` | string (max 20 chars) | no |  |

### `POST` /contact
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `name` | string (min 1 chars, max 120 chars) | **yes** |  |
| `email` | email string | **yes** |  |
| `phone` | string (max 30 chars) | no |  |
| `subject` | string (max 150 chars) | no |  |
| `message` | string (min 10 chars, max 3000 chars) | **yes** |  |
| `website` | string (max 200 chars) | no |  |

### `POST` /newsletter/confirm
*Who can call it:* Public

**Body** (`confirmSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `token` | string (min 20 chars, max 200 chars) | **yes** |  |

### `POST` /newsletter/subscribe
*Who can call it:* Public

**Body** (`subscribeSchema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `email` | email string | **yes** |  |
| `language` | one of: `en`, `es` | no | `"en"` |
| `source` | string (max 40 chars, pattern `^[a-z0-9_-]*$`) | no |  |
| `website` | string (max 200 chars) | no |  |

### `POST` /orders/track
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `orderNumber` | string (pattern `^MD-\d{4,10}$`) | **yes** |  |
| `email` | email string | **yes** |  |

### `POST` /payments/paypal/capture
*Who can call it:* Public

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `order` | string (min 3 chars, max 40 chars) | **yes** |  |
| `token` | string (min 5 chars, max 80 chars, pattern `^[A-Za-z0-9_-]+$`) | **yes** |  |

### `GET / POST` /products/:slug/reviews
*Who can call it:* Public

**Body** (`reviewCreate`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `rating` | integer (min 1, max 5) | **yes** |  |
| `title` | string (max 100 chars) | no |  |
| `body` | string (min 10 chars, max 2000 chars) | **yes** |  |

### `POST` /products/by-ids
*Who can call it:* Public

**Body** (`schema`)

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `ids` | list of string (max 24 items) | **yes** |  |

### `GET` /products
*Who can call it:* Public

**Query string** (`query`)

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `q` | string (max 100 chars) | no |  |
| `category` | string (max 100 chars) | no |  |
| `minPrice` | integer (min 0, max 9007199254740991) | no |  |
| `maxPrice` | integer (min 0, max 9007199254740991) | no |  |
| `sort` | one of: `newest`, `price_asc`, `price_desc`, `popular`, `rating` | no |  |
| `badge` | one of: `hot`, `bestseller`, `on_sale`, `new`, `deal_of_day`, `top_viewed` | no |  |
| `inStock` | one of: `true`, `false` | no |  |

### `POST` /webhooks/mock
*Who can call it:* Payment provider only

**Body** (`schema`) · strict

| Field | Type / limits | Required | Default |
|---|---|---|---|
| `orderNumber` | string | **yes** |  |
| `outcome` | one of: `approved`, `declined` | **yes** |  |

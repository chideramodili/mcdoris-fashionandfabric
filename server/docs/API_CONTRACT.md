# McDoris Fashion & Fabrics — API Contract v0.24 (DRAFT)

> v0.24 changes: **website integration.** New content kind `order_whatsapp` (`whatsapp` digits with country code, `message` text where `{product}` and `{link}` are filled in by the website): read publicly with `GET /content/order_whatsapp`, saved by staff with `/admin/content/order_whatsapp`. An `appointment` block may be saved with an empty `whatsapp` while `enabled` is false. Categories gain `showOnHome` (admin create/update accept it; the public category tree returns it). Creating a product or category without typing a web address now adds `-2`, `-3`... when the name is already used, instead of failing. Products gain optional `brand` and `saleEndsAt` (admin create/update accept both; `null` clears). Public product detail and product cards now return `brand`, `saleEndsAt` and `stockLeft` (the exact quantity, only when stock is low and the item has no variants, otherwise `null`). Product cards also return `category: {slug, name}`, the top-level category. New content kinds under `/content/:kind` and `/admin/content/:kind`: `testimonial` (`name, role?, quote, rating 0-5, photo?`), `deal` (`title, text?, label?, discount?, buttonLabel?, buttonLink?, productSlugs[]`, end date is the item's `endsAt`) and `appointment` (`enabled, title, text?, buttonLabel, whatsapp` digits only, `message?`). New optional server setting `PROXY_SECRET`: when the website forwards visitors' requests it sends the visitor address in `x-mcd-client-ip` and the secret in `x-mcd-proxy-secret`; the address is only trusted when the secret matches, so rate limits apply per visitor.
>
> v0.23 changes: **single admin.** Adding, editing or resetting other staff accounts (`POST /admin/staff`, `PATCH /admin/staff/:id`, `POST /admin/staff/:id/2fa-reset`) is refused with **403 `STAFF_MANAGEMENT_DISABLED`** unless the server setting `STAFF_MANAGEMENT=on`. `GET /admin/staff` still lists the account. The admin UI should not show an "add staff" screen. The one admin account is created with `npm run seed:owner`.
>
> v0.22 changes: **online ordering can be switched off** (server setting `ONLINE_ORDERING`, off by default). While it is off the site is a showcase: `GET /settings/public` returns `ordering: { enabled: false }`, and every cart-changing, checkout, payment and payment-webhook request is refused with **403 `ORDERING_DISABLED`**. `GET /cart` still answers (an empty cart) and `POST /cart/merge` after sign-in is a harmless no-op that returns an empty cart, so the sign-in screens need no special case. While off, `payments`, `loyalty.enabled`, `pickupEnabled`, `freeShippingOverCents` and `newsletter.welcomeOffer` in the public settings are also switched off/empty, so nothing about buying is shown. The frontend should hide the cart, checkout, order history and any "Add to cart" while `ordering.enabled` is false. Catalogue, services, bookings, contact, newsletter, sign-up and sign-in are unaffected. The WhatsApp number is `store.whatsapp` in the public settings (an international number such as `+12409409615`); a link that opens a chat with the shop is `https://wa.me/12409409615?text=<url-encoded message>` (digits only in the number).
>
> v0.21 changes: Clover stock sync (section 9r, admin only; storefront unchanged).
>
> v0.20 changes: a typed TypeScript client for the frontend is in `docs/client-api/` (see its README). The API itself is unchanged.

> v0.14 changes: **staff login can now take two steps** (section 9l). `POST /admin/auth/login` may answer `{twoFactorRequired:true, challenge}` instead of `{user}`: the admin login screen must handle both. Public site unchanged.

> v0.13 changes: Spanish suggestions for staff built (section 9k). Admin only; off until a translation service is connected.

> v0.12 changes: bulk product import from CSV built (section 9j). Admin only.

> v0.11 changes: admin dashboard, sales reports and audit log built (section 9i). Nothing changes for the public site.

> v0.10 changes: blog and newsletter built (section 7a and 9h). Blog posts are a new content kind `post`; the sign-up form uses double opt-in. Frontend pages needed: **`/newsletter/confirm?token=`** (calls `POST /newsletter/confirm {token}`) and the existing `/unsubscribe?token=` (calls `POST /marketing/unsubscribe`). `GET /settings/public` gains `newsletter:{enabled, welcomeOffer:{percentOff,minSubtotalCents}|null}`: show the sign-up form only when `enabled`. Admin settings gain a `newsletter` section.

> v0.9 changes: text updates and cart reminders (section 5d). Forms gain optional checkboxes: `POST /checkout/orders` accepts `smsOptIn` and `whatsappOptIn`; `POST /bookings` accepts the same two. Each needs a valid phone number (422 on `contact.phone` / `customer.phone` otherwise). **Show the boxes only when `GET /settings/public` → `messaging.smsEnabled` / `whatsappEnabled` is true.** New frontend page: **`/unsubscribe?token=`** (calls `POST /marketing/unsubscribe {token}`).

> v0.8 changes: content, contact form and reviews built. **Section 7 is replaced by what is below** (paths changed: `/content/faq`, `/content/banner`, `/content/gallery`, `/content/job`, `/pages`; there is no separate `/faqs`, `/banners`, `/announcements`). Blog and newsletter are NOT built yet.

> v0.7 changes: bookings built; **section 6 is replaced by what is below** (the earlier draft's `serviceId`, `slotStart`, `payment` and `pending_payment` no longer apply: booking is free for now, pay in the shop). New frontend page needed: **`/booking/manage?number=BK-…&token=…`** (view and cancel; the token comes from the confirmation email, `POST /bookings` also returns it as `manageToken`).

> v0.6 changes: coupons and loyalty points built (sections 5b and 9e). Cart gains `coupon`; `POST /checkout/quote` and `POST /checkout/orders` accept `redeemPoints` (whole number, signed-in only) and return coupon/loyalty info. Order objects gain `coupon` and `pointsUsed`; totals gain `loyaltyDiscount`.

> v0.5 changes: customer accounts built (section 5a below). Frontend pages needed: **`/verify-email?token=`** (calls `POST /auth/verify-email {token}`), **`/reset-password?token=`** (calls `POST /auth/reset-password {token,newPassword}`), and the forgot-password form. After every sign-in/registration call **`POST /cart/merge`** so the guest cart moves into the account.

> v0.4 changes: admin order management and order emails (section 9d). `POST /checkout/orders` also reads `?lang=en|es` (the language of the customer's emails). Emails link to **`/order/track?number=MD-…`**: the frontend needs a page at that address with a prefilled order-number field (customer enters their email; it calls `POST /orders/track`).
>
> v0.3 changes: cart, checkout, orders, settings and image uploads are built (sections 2, 3, 4, 7 partly, 9c). **Payment return:** the browser must save `order.number` and `order.statusToken` (e.g. in localStorage) BEFORE redirecting to Clover, because Clover's return address is fixed in the Clover dashboard and may not carry them. The confirmation page reads them back and polls `/orders/:number/status?token=`.

> v0.2 changes: admin sign-in flow and staff management detailed (section 9a); `GET /categories` returns the tree as a plain array; `minPrice`/`maxPrice` are in **cents**; admin product fields use `priceCents` etc.; `DELETE /admin/products/:id` archives. Built so far: sections 1 (except reviews, suggest), 5 (auth only) and 9a/9b.

Base path: `/api/v1` · Format: JSON · Stack: Next.js (App Router) + TypeScript + MongoDB.
Purpose: the frontend builds screens against this list (using mock data) while the backend is built. Any change is agreed by both sides before it is made.

Principle: the backend decides prices, discounts, stock, tax, shipping, totals, permissions and payment status. The browser only displays them.

### 5a. Account details (built)
All need a signed-in customer and, for writes, the CSRF header. Errors use the usual `{error:{code,message,fields?}}` shape.

- `POST /cart/merge` — no body; returns the cart. Safe when there is nothing to merge.
- `POST /auth/verify-email {token}` → `{ok:true}`; `POST /auth/resend-verification` → `{ok:true}`.
- `POST /auth/forgot-password {email}` → always `{ok:true}` (never reveals if the email exists). `POST /auth/reset-password {token,newPassword}` signs out all devices; code `INVALID_TOKEN` if expired/used.
- `GET /account/profile` → `{user}`; `PATCH` any of `name, phone (null clears), language, marketingConsent` → `{user}`. Email cannot be changed here.
- `GET /account/addresses` → `{addresses:[{id,label,name,phone,line1,line2,city,state,postalCode,country,isDefault}]}`; `POST` (max 10, first becomes default) → 201 `{address}`; `PATCH /:id`; `DELETE /:id` (next oldest becomes default). US addresses need 2-letter state and a valid ZIP.
- `POST /account/change-password {currentPassword,newPassword}` — other devices are signed out; code `WRONG_PASSWORD`.
- `GET /account/orders?page=` → `{orders:[…same shape as order status…],page,pageSize,total}`; `GET /account/orders/:number` adds `shippingAddress` and `contact`. Guest orders placed with the same email appear only once the account email is verified.
- `GET /account/wishlist?lang=` → `{items:[{addedAt,product:<product card>}],count}`; `POST {productId}` (idempotent) → 201; `DELETE /account/wishlist/:productId`.

### 5b. Coupons and loyalty (built)
- `POST /cart/coupon {code}` → cart (with `coupon:{code,type,freeShipping,discount}` and discounted `totals`). Errors: `COUPON_INVALID` (422, same message for unknown/expired/used-up; a different one for minimum spend), `EMPTY_CART`. Rate-limited. `DELETE /cart/coupon` removes it. If a coupon stops being valid later, the cart returns a warning `{code:"COUPON_INVALID", itemId:"coupon"}` and no discount.
- `POST /checkout/quote` body adds `redeemPoints` (default 0). Response adds `coupon` and, for signed-in customers, `loyalty:{balance,maxRedeemablePoints,pointsUsed,pointsToEarn}`. Error `POINTS_INVALID` (422). Free-shipping coupons make `shipping` 0; percent/fixed coupons reduce `totals.discount`; points reduce `totals.loyaltyDiscount`. Sales tax is charged on the discounted products amount.
- `POST /checkout/orders` takes the same `redeemPoints`. The coupon use and points are reserved with the order and given back automatically if the order is not paid within 30 minutes. Points are earned when payment is confirmed (not before), and partly taken back on refunds.
- `GET /account/loyalty` → `{enabled,balance,rules,history[]}`. `GET /settings/public` now includes `loyalty` rules (`enabled`, `pointsPerDollar`, `centsPerPoint`, `minRedeemPoints`, `maxRedeemPercent`). Loyalty is OFF until the client confirms rules (Admin Settings → loyalty).

### 9e. Admin: coupons and loyalty (owner, manager)
- `GET/POST /admin/coupons`, `GET/PATCH/DELETE /admin/coupons/:id`. Create: `{code, type: percent|fixed|free_shipping, percentOff?, amountOffCents?, maxDiscountCents?, minSubtotalCents, startsAt?, endsAt?, maxUses?, perCustomerLimit?, active, description?}`. Code and type cannot change later. DELETE only works for never-used coupons; otherwise PATCH `{active:false}`.
- `POST /admin/loyalty/adjust {email, points (+/-), note}` → `{email,balance}`.
- `PATCH /admin/settings` now also accepts a `loyalty` section.

---

## 0. Conventions

| Topic | Rule |
|---|---|
| Money | Integer **cents**, always with currency: `{ "amount": 2500, "currency": "USD" }` = $25.00. Currency is always USD. |
| Dates | ISO 8601, UTC (`2026-12-01T14:30:00Z`). The frontend formats them for display. |
| IDs | Opaque strings. Products, categories, pages and services also have a `slug` for URLs. |
| Language | `?lang=en` or `?lang=es` (default `en`). Translated fields come back as plain strings in that language. The admin sees both. |
| Pagination | `?page=1&limit=24` (max 100) → `{ "items": [...], "page": 1, "limit": 24, "total": 312 }` |
| Quantities | A number. Fabric sold by the yard may allow fractions; each product defines `minQuantity` and `quantityStep`. |
| Errors | HTTP status + `{ "error": { "code": "OUT_OF_STOCK", "message": "...", "fields": { "email": "Invalid email" } } }` |
| Status codes | 200/201 ok · 400 bad input · 401 not signed in · 403 not allowed · 404 not found · 409 conflict (stale price, stock) · 422 validation · 429 rate limited · 500 server error |
| Auth | Secure httpOnly cookie session. Mutating requests send the `X-CSRF-Token` header (from `GET /auth/csrf`). |
| Guests | A guest gets a signed `cart` cookie automatically. No account is needed to check out. |
| Rate limits | Login, register, reset, contact, newsletter, track-order and checkout are limited. Respect `429` + `Retry-After`. |

---

## 1. Catalogue (public)

| Method | Path | Notes |
|---|---|---|
| GET | `/categories` | Full tree: `[{ id, slug, name, image, children: [...] }]` |
| GET | `/categories/:slug` | Category, breadcrumb and its children |
| GET | `/products` | Query: `q`, `category` (slug, includes children), `minPrice`, `maxPrice`, `sort` (`newest`, `price_asc`, `price_desc`, `popular`, `rating`), `badge` (`hot`, `bestseller`, `on_sale`, `new`, `deal_of_day`, `top_viewed`), `inStock=true`, `page`, `limit` |
| GET | `/products/:slug` | Full product (shape below) |
| GET | `/products/:slug/related` | Related products |
| POST | `/products/by-ids` | Body `{ ids: [...] }` — used for recently viewed (list kept in the browser) and compare (max 4) |
| GET | `/search/suggest?q=` | Quick suggestions while typing |
| GET | `/products/:slug/reviews` | Approved reviews, paginated, plus rating summary |

**Product shape**
```json
{
  "id": "p_123", "slug": "african-ankara-wax-print-083",
  "name": "African Ankara Wax Print #083",
  "description": "…", "category": { "id": "c_1", "slug": "ankara", "path": ["Fabrics", "Ankara"] },
  "images": [{ "url": "…", "alt": "…", "width": 1200, "height": 1600 }],
  "soldBy": "set",                       // yard | set | unit | roll | piece
  "unitLabel": "6 yards",                // shown next to the price
  "price": { "amount": 2500, "currency": "USD" },
  "compareAtPrice": null,                // original price when discounted
  "discountPercent": null,
  "minQuantity": 1, "quantityStep": 1,
  "options": [{ "name": "Color", "values": ["Orange", "Purple"] }],
  "variants": [{ "id": "v_1", "options": { "Color": "Orange" }, "price": { "amount": 2500, "currency": "USD" }, "availability": "in_stock", "image": "…" }],
  "availability": "in_stock",            // in_stock | low_stock | out_of_stock | preorder | made_to_order
  "leadTimeDays": null,                  // for preorder / made_to_order
  "badges": ["hot"],
  "rating": { "average": 4.5, "count": 12 },
  "seo": { "title": "…", "description": "…" }
}
```
Exact stock numbers are not exposed, only `availability`.

---

## 2. Cart (guest or signed in)

| Method | Path | Notes |
|---|---|---|
| GET | `/cart` | Current cart with server-calculated totals |
| POST | `/cart/items` | `{ productId, variantId?, quantity }` |
| PATCH | `/cart/items/:itemId` | `{ quantity }` |
| DELETE | `/cart/items/:itemId` | Remove |
| POST | `/cart/coupon` | `{ code }` · DELETE `/cart/coupon` removes it |
| POST | `/cart/merge` | Called after sign-in to merge the guest cart into the account |

**Cart shape**
```json
{
  "items": [{ "id": "i_1", "product": { "id": "…", "name": "…", "image": "…", "slug": "…" }, "variant": { "id": "…", "options": {} }, "quantity": 2, "unitPrice": { "amount": 2500, "currency": "USD" }, "lineTotal": { "amount": 5000, "currency": "USD" }, "availability": "in_stock" }],
  "totals": { "subtotal": {}, "discount": {}, "loyaltyDiscount": {}, "shipping": null, "tax": null, "total": {} },
  "coupon": { "code": "WELCOME10", "description": "…" },
  "warnings": [{ "itemId": "i_1", "code": "PRICE_CHANGED | LOW_STOCK | UNAVAILABLE", "message": "…" }]
}
```
Shipping and tax are `null` until an address is known (see checkout).

---

## 3. Checkout and payment (guest allowed)

| Method | Path | Notes |
|---|---|---|
| POST | `/checkout/shipping-rates` | `{ shippingAddress }` → USPS options `[{ id, label, price, estimatedDays }]`, plus `pickup` if offered. Rates are valid for a short time. US addresses get live USPS prices when switched on (see 9m); everything else uses the flat table. |
| POST | `/checkout/quote` | `{ shippingAddress, shippingRateId }` → final totals including shipping and tax |
| POST | `/checkout/orders` | Creates the order and the Clover payment session (below) |
| GET | `/orders/:orderNumber/status?token=` | Polling after payment. Frontend shows the confirmation only when `paymentStatus` is `paid`. |

**`POST /checkout/orders` body**
```json
{
  "contact": { "email": "…", "phone": "…" },
  "shippingAddress": { "name": "", "line1": "", "line2": "", "city": "", "state": "", "postalCode": "", "country": "US" },
  "billingAddress": null,
  "shippingRateId": "…",
  "notes": "",
  "acceptedTerms": true,
  "marketingOptIn": false,
  "createAccount": false
}
```
**Response:** `{ "order": { "number": "MD-100245", "statusToken": "…" }, "payment": { "redirectUrl": "https://…clover…" } }`
Flow: frontend saves `number` + `statusToken` in the browser, then redirects to `redirectUrl` → customer pays on Clover → Clover calls our webhook → Clover sends the customer back to the fixed return address (`/order/confirmation`) → the page reads the saved number + token and polls `/orders/:number/status?token=` every 2 seconds (stop after ~60 s and say "we're confirming your payment, you'll get an email"). **A redirect back is not proof of payment;** show success only when `paymentStatus` is `paid`.

**Checkout details (built)**
- `POST /checkout/shipping-rates` body `{ shippingAddress: { country, state?, postalCode? } }` (US needs a 2-letter `state`) → `{ rates: [{ id, label, price, estimatedDays, type: "shipping"|"pickup", free }], problem: null|"NO_ZONE"|"TOO_HEAVY" }`. When `problem` is set, show "contact us for a shipping quote".
- `POST /checkout/quote` body `{ shippingAddress?, shippingRateId }` → `{ shippingRate, totals: { subtotal, discount, loyaltyDiscount, shipping, tax, taxLabel, total } }`. Nothing is reserved.
- `POST /checkout/orders` — the body is exactly the example above. **Never send prices or totals** (unknown fields are rejected). Errors: 409 `CART_INVALID` (fields = cart item ids → reason), 409 `OUT_OF_STOCK`, 409 `STALE_RATE`, 422 `SHIPPING_UNAVAILABLE`, 502 `PAYMENT_UNAVAILABLE`. Stock is held for 30 minutes.
- Shipping is flat-rate by destination zone and weight for launch (live USPS rates can replace it later without changing these shapes). Store pickup uses `shippingRateId: "pickup"` and no address when enabled.
- `shippingAddress` fields: `name, line1, line2?, city, state, postalCode, country` (US: 2-letter state, 5 or 9 digit ZIP).
- Guest order tracking `POST /orders/track { orderNumber, email }` returns the order without street address or phone.

**Statuses (kept separate)**
- `paymentStatus`: `pending` · `paid` · `failed` · `refunded` · `partially_refunded`
- `orderStatus`: `pending_payment` · `confirmed` · `processing` · `completed` · `cancelled`
- `fulfilmentStatus`: `unfulfilled` · `packed` · `shipped` · `delivered` · `ready_for_pickup`

Policy: all sales are final. Refunds are done only by staff from the admin.

---

## 4. Orders (guest tracking and account)

| Method | Path | Notes |
|---|---|---|
| POST | `/orders/track` | `{ orderNumber, email }` → order detail and tracking (guests) |
| GET | `/account/orders` | Signed-in customer's orders |
| GET | `/account/orders/:orderNumber` | Detail: items (snapshot of name, options, price at purchase), totals, statuses, tracking number and link, history |

---

## 5. Accounts

| Method | Path |
|---|---|
| GET | `/auth/csrf` |
| POST | `/auth/register` · `/auth/login` · `/auth/logout` |
| GET | `/auth/me` |
| POST | `/auth/verify-email` · `/auth/resend-verification` |
| POST | `/auth/forgot-password` · `/auth/reset-password` |
| GET / PATCH | `/account/profile` (name, phone, language, marketing consent) |
| GET / POST / PATCH / DELETE | `/account/addresses` (`/:id`, with `isDefault`) |
| POST | `/account/change-password` |
| GET / POST / DELETE | `/account/wishlist` (`POST { productId }`, `DELETE /:productId`) |
| GET | `/account/loyalty` — balance, history, rules |
| POST | `/products/:slug/reviews` — signed-in; `verifiedPurchase` is set by the server; goes through moderation |

### 5d. Text updates and cart reminders (built; setup in docs/MESSAGING.md)
- Order paid, order shipped, booking confirmed and booking reminder are also sent by SMS and/or WhatsApp to customers who ticked the matching box. Message language follows the order/booking language (`?lang=`).
- Cart reminder emails go only to customers who agreed to marketing emails (signed-in with marketing consent and a verified email, or a guest who ticked `marketingOptIn` at checkout). Switched off by default; admin controls it in `abandonedCart` settings.
- `POST /marketing/unsubscribe` — body `{token}` (or `?token=`); no sign-in or CSRF header needed. → `{ok:true}`, or 400 `INVALID_TOKEN`. Ticking the marketing box again (checkout, or `PATCH /account/profile {marketingConsent:true}`) re-subscribes.
- `PATCH /admin/settings` accepts `messaging {smsEnabled, whatsappEnabled}` and `abandonedCart {enabled, confirmedByClient, delayHours, maxReminders, secondDelayHours, couponCode}`.

---

## 6. Services and bookings (built)

Services: Fashion Consultancy, Sewing in Action, Alterations, Head Tying (starting values are placeholders; staff edit them in the admin). No online payment: customers pay in the shop. All times are ISO instants (UTC); show them in `timezone` (default `America/New_York`). Opening hours, notice period and cancellation window are in `GET /settings/public` → `booking`.

| Method | Path | Notes |
|---|---|---|
| GET | `/services?lang=` | `{services:[{slug,name,description,image,durationMinutes,price|null}]}`; `price:null` = price on request |
| GET | `/services/:slug/availability?from=YYYY-MM-DD&days=1..31` | `{service,timezone,from,to,days:[{date,slots:[{start,end}]}]}` — only free start times |
| POST | `/bookings?lang=` | CSRF. `{serviceSlug, start, customer:{name,email,phone}, notes?, acceptedTerms:true}` → 201 `{booking, manageToken}`. `start` must be one of the offered slots. Errors: `SLOT_TAKEN` (409; refresh the times), `LIMIT_REACHED`, `NOT_FOUND`, 422 field errors |
| GET | `/bookings/:number?token=` | The customer's booking (token from the email link, or signed in as the account that booked). Same 404 for everything else |
| POST | `/bookings/:number/cancel` | CSRF. `{token?}`. Error `TOO_LATE_TO_CANCEL` (409) inside the cancellation window — show "please call or WhatsApp us" |
| GET | `/account/bookings` | Signed-in customer's bookings |

Booking object: `{number,status,service:{slug,name},start,end,timezone,price|null,customer,notes,canCancel}`. Status: `pending` (only if staff must confirm) · `confirmed` · `cancelled` · `completed` · `no_show`. Emails (EN/ES): confirmation, cancellation, 24-hour reminder, plus an alert to the shop.

---

## 7. Content and store info (public) — built

All accept `?lang=en|es` (Spanish falls back to English when a translation is missing). Items switched off, or outside their start/end dates, are never returned.

| Method | Path | Notes |
|---|---|---|
| GET | `/settings/public` | Store details, hours, free-shipping threshold, languages, loyalty rules, booking rules |
| GET | `/pages` | `{pages:[{slug,title}]}` for the footer menu |
| GET | `/pages/:slug` | `{page:{slug,title,body}}`. `body` is **Markdown** (no raw HTML is ever stored): render with a sanitising Markdown component. Starting pages to create in the admin: `about`, `shipping-policy`, `return-policy`, `privacy`, `terms` |
| GET | `/content/faq?group=` | `{items:[{id,question,answer,group}]}` |
| GET | `/content/banner?placement=home_hero\|announcement\|promo` | `{items:[{id,placement,title,subtitle,buttonLabel,link,image,mobileImage}]}` |
| GET | `/content/gallery?group=` | `{items:[{id,image,caption,group}]}` |
| GET | `/content/job` | Open hiring adverts `{items:[{id,title,description,location,applyEmail,applyUrl,closesAt}]}`. **Empty list = show no hiring banner.** Staff switch an advert off with one click, and it also disappears after `closesAt` |
| POST | `/contact` | CSRF. `{name,email,phone?,subject?,message,website?}` → `{ok:true}`. Add a hidden input named `website` that real visitors never fill (anti-spam); 5 messages per hour per visitor |
| GET | `/posts?page=&limit=&tag=` | Blog list, newest first: `{items:[{slug,title,excerpt,coverImage,author,tags,publishedAt}],page,limit,total}`. No full text in the list. |
| GET | `/posts/:slug` | `{post:{slug,title,excerpt,body,coverImage,author,tags,publishedAt}}`. `body` is Markdown (no raw HTML stored). A post can be scheduled: it appears from its start date. |
| POST | `/newsletter/subscribe` | CSRF. `{email, language?, source?, website?}` → always `202 {ok:true}` (same answer for known addresses). Sends a confirmation email; nobody is subscribed until they click it. 404 `NOT_AVAILABLE` while the newsletter is switched off. Add a hidden input named `website` (spam trap). 10 per hour per visitor, 3 per hour per address. |
| POST | `/newsletter/confirm` | CSRF. `{token}` → `{ok:true, couponCode: string\|null}`. `couponCode` is this person's own one-time welcome code (only if the shop switched the welcome offer on); the same code is in their welcome email. Wrong, used or expired (48 h) token → 400 `INVALID_TOKEN`. |

### 5c. Reviews (built)
- `GET /products/:slug/reviews?page=` → `{summary:{average,count,distribution{1..5}},page,pageSize,reviews:[{id,author,rating,title,body,verifiedPurchase,shopReply,createdAt}]}`. Only approved reviews; authors appear as "Ana O.".
- `POST /products/:slug/reviews` (signed in, CSRF) `{rating 1-5, title?, body ≥10 chars}` → 201 `{review:{id,status:"pending",verifiedPurchase}}`. Held for moderation. `verifiedPurchase` is worked out by the server from the customer's paid orders. Error `ALREADY_REVIEWED` (409).
- `GET /products/:slug/reviews/mine` → `{review|null}` (any status, so the form can say "awaiting approval"); `DELETE` the same path removes your own review.
- Product `rating` in product cards/details updates when staff approve or reject.

---

## 8. Backend-only

- `POST /webhooks/clover` — signature verified, safe to receive twice. Updates payments, orders and bookings.
- Notifications sent automatically (email first; WhatsApp and SMS through the same system): order confirmation, payment failed, shipped, delivered, booking confirmed/reminder/cancelled, welcome, abandoned-cart reminder (only with consent), low stock and new-order alerts to staff. Failures are recorded.
- Scheduled jobs: release unpaid stock reservations, abandoned-cart reminders, booking reminders.

---

## 9. Admin API (`/api/v1/admin/...`, staff sign-in, role-checked on every call)

Roles: `owner` (everything) · `manager` · `staff` · `support`. The owner defines what each role may do.

| Area | Capabilities |
|---|---|
| Auth | `POST /admin/auth/login` · `logout` · `me`, two-step verification for owner/manager |
| Products | List, create, edit, archive; set status (`draft`/`published`/`archived`), price, discount, badges, sold-by unit, options/variants, weight and package size, lead time; bulk edit and CSV import |
| Images | Request an upload link, then attach, reorder and delete (type and size validated) |
| Categories | Create, edit, move, reorder (tree) |
| Inventory | Set or adjust stock with a reason; movement history; low-stock list |
| Orders | List and filter; detail; update fulfilment; add tracking; buy/print USPS label; cancel; full or partial refund; resend emails; internal notes |
| Bookings and services | Edit services; set weekly hours, days off, capacity; view and change bookings |
| Marketing | Coupons, promotions, welcome offer, loyalty rules, abandoned-cart settings, newsletter list |
| Reviews | Approve, reject, reply |
| Content | Pages, FAQs, banners, hiring banner on/off, blog, gallery; **both languages shown side by side**, with machine-translated drafts to review |
| Customers | List, view orders, loyalty adjustments |
| Staff | Invite, change role, disable |
| Reports | Sales by period, top products, low stock, coupon use, booking summary, CSV export |
| Settings | Store info, hours, shipping settings and free-shipping threshold, tax settings, notification channels and templates |
| Audit log | Who did what and when (read-only) |

### 9a. Admin sign-in and staff (built)

Flow: `GET /auth/csrf` (once) → `POST /admin/auth/login` `{ email, password }` → cookie is set → `GET /admin/auth/me` on every page load. Every `POST/PATCH/DELETE` sends header `X-CSRF-Token`.

| Method | Path | Notes |
|---|---|---|
| POST | `/admin/auth/login` | Returns `{ user: { id, email, name, role, mustChangePassword, ... } }`. 401 `INVALID_CREDENTIALS`; 429 `ACCOUNT_LOCKED` (5 wrong passwords = 15 min). |
| GET | `/admin/auth/me` | 401 → show login screen. Use `role` to decide which menu items to show. |
| POST | `/admin/auth/logout` | |
| POST | `/admin/auth/change-password` | `{ currentPassword, newPassword }` (min 12 chars). Signs out other devices. |
| GET | `/admin/staff` | owner, manager. `{ items: [{ id, email, name, role, status, lastLoginAt }] }` |
| POST | `/admin/staff` | owner only. `{ name, email, role, temporaryPassword }`. Role is one of `owner`, `manager`, `staff`, `support`. |
| PATCH | `/admin/staff/:id` | owner only. Any of `{ name, role, status: "active"\|"disabled", resetPassword }`. Takes effect at once (the person is signed out). 409 `LAST_OWNER` if it would remove the last owner. Cannot change yourself. |

**Forced password change:** when `mustChangePassword` is `true` (new staff, or after a reset), every admin call except `me`, `logout` and `change-password` returns 403 `PASSWORD_CHANGE_REQUIRED`. The frontend shows only a "choose a new password" screen.

**Roles (fixed for launch):** owner = everything · manager = catalogue, staff list, audit · staff = catalogue edit · support = catalogue read-only. More permissions are added as each area is built.

### 9b. Admin catalogue (built)

| Method | Path | Notes |
|---|---|---|
| GET / POST | `/admin/categories` | Flat list with `parent` id (frontend builds the tree). `POST { name: { en, es? }, slug?, parent?, description?, image?, sortOrder?, active? }` |
| PATCH / DELETE | `/admin/categories/:id` | 409 `CATEGORY_NOT_EMPTY` if it has sub-categories or products. A category cannot be moved inside itself. |
| GET | `/admin/products` | `?status=draft\|published\|archived&category=<id>&q=&lowStock=true&page=&limit=` |
| POST | `/admin/products` | Required: `name.en`, `category`, `priceCents`. `slug` is generated from the name if omitted. |
| GET / PATCH | `/admin/products/:id` | Partial update; send `null` to clear a field. Unknown fields are rejected. |
| DELETE | `/admin/products/:id` | Archives (never hard-deletes). |

Admin product fields: `name{en,es}`, `description{en,es}`, `category`, `status`, `images[{url (https only), alt{en,es}}]`, `soldBy`, `unitLabel{en,es}`, `priceCents`, `compareAtPriceCents`, `discountPercent`, `minQuantity`, `quantityStep`, `options[{name,values[]}]`, `variants[{options,priceCents?,stock,image?}]`, `trackStock`, `stock`, `lowStockThreshold`, `stockMode` (`ready_stock|preorder|made_to_order`), `leadTimeDays`, `badges[]`, `weightOunces`, `dimensionsInches{length,width,height}`, `seo`. Rating, view count and reserved stock are set by the server only.
Images: for now the admin supplies https image links; the upload flow is added once a storage service is chosen.

### 9c. Admin settings and image uploads (built)

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/settings` | owner, manager. Returns `{ store, shipping, tax, languages }`. `shipping.confirmedByClient: false` means the prices are still placeholders: show a banner. |
| PATCH | `/admin/settings` | Send one or more whole sections (`store`, `shipping`, `tax`, `languages`). Each is validated in full and replaces the saved section. |
| GET | `/settings/public` | Public: store name, address, phones, WhatsApp, email, hours, social links, free-shipping threshold, pickup on/off, languages. |
| POST | `/admin/uploads` | Step 1 of image upload (permission only). Use `upload()` from `@vercel/blob/client` with `handleUploadUrl: "/api/v1/admin/uploads"` and header `X-CSRF-Token`. JPEG, PNG or WebP, max 10 MB. The returned `blob.url` goes into the product's `images[].url` via `PATCH /admin/products/:id`. |

Tax settings: `{ enabled, label, rateBasisPoints (600 = 6.00%), states: ["MD"], taxShipping }`. Shipping settings: zones with weight brackets (`upToOunces`, `priceCents`), `freeShippingOverCents`, `handlingCents`, `pickup`.

### 9d. Admin orders (built)

Roles: owner, manager, staff, support can view; owner, manager, staff can fulfil and add notes; **only owner and manager can record refunds**.

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/orders` | `?paymentStatus=paid\|pending\|failed\|refunded\|partially_refunded\|all&orderStatus=&fulfilmentStatus=&q=<order number or email>&flagged=true&page=&limit=`. Unpaid checkouts are hidden unless `paymentStatus=all` or `pending`. Rows: `{ number, createdAt, customer{name,email}, itemCount, total, paymentStatus, orderStatus, fulfilmentStatus, shippingType, flags }` |
| GET | `/admin/orders/:number` | Full order: contact, full address, items (snapshot), totals incl. `refunded`, payment ids, tracking, refunds, internal notes, history |
| POST | `/admin/orders/:number/fulfilment` | `{ status: "packed"\|"shipped"\|"ready_for_pickup"\|"delivered", tracking?: { carrier?, number, url? } }`. Forward only. `shipped` needs `tracking.number`. The customer is emailed on `shipped` and `ready_for_pickup`; response includes `emailSent`. 409 `BAD_TRANSITION`, `NOT_PAID`, `CONFLICT` |
| POST | `/admin/orders/:number/refund` | `{ amountCents, note, restock? }`. **Records** a refund staff already made in Clover (it does not move money). Cannot exceed what is left. `restock: true` only with a full refund. All sales are final: for genuine exceptions only. |
| POST | `/admin/orders/:number/notes` | `{ text }` internal note (staff only) |
| POST | `/admin/orders/:number/resend-email` | `{ type: "confirmation"\|"shipped" }` → `{ sent }` |

`flags` on an order mean a person must look at it: `stock_conflict` (paid after the stock hold expired) and `payment_mismatch` (Clover amount did not match). Show these prominently.

Emails sent automatically: order confirmation (customer) and new-order alert (to `store.notificationEmail`) when payment is confirmed; shipped / ready-for-pickup when fulfilment changes. English or Spanish per the order's language. Every attempt is recorded; a failed email never affects an order.

Every admin write (price change, refund, role change, publish, delete) is recorded in the audit log.

### 9f. Admin: bookings and services
- `GET/POST /admin/services`, `PATCH /admin/services/:id` (owner/manager write; all staff read). Fields: `slug` (fixed), `name{en,es}`, `description{en,es}`, `image`, `durationMinutes` and `bufferMinutes` (multiples of 5), `priceCents|null`, `capacity` (bookings that may overlap, default 1), `active`, `sortOrder`. Edits affect new bookings only.
- `GET /admin/bookings?status=&from=&to=&q=&page=` (dates are shop-local, inclusive; `q` = number, email, name or phone). `GET /admin/bookings/:number`.
- `POST /admin/bookings` — staff enter a phone/WhatsApp/walk-in booking: `{serviceSlug,start,customer,notes?,status:"confirmed"|"pending",notifyCustomer}`. Opening hours and notice are not enforced for staff; double-booking is.
- `PATCH /admin/bookings/:number {status, note?, notifyCustomer}` — pending→confirmed/cancelled; confirmed→cancelled/completed/no_show. Cancelling frees the time.
- `PATCH /admin/settings` accepts a `booking` section (hours per weekday, `closedDates`, `slotMinutes`, `leadHours`, `maxDaysAhead`, `cancelHoursBefore`, `autoConfirm`, `timezone`).

### 9g. Admin: content, messages, reviews
- **Content** — `GET/POST /admin/content/:kind`, `PATCH/DELETE /admin/content/:kind/:id`, where `:kind` is `page | faq | banner | gallery | job` (staff, manager, owner write; support reads). Create body: `{key?, data, active, sortOrder, startsAt?, endsAt?}`. `key` is the page address (pages only, cannot change). `data` per kind (English required where marked; Spanish optional):
  - `page`: `{title:{en*,es}, body:{en,es}}` (Markdown)
  - `faq`: `{question:{en*,es}, answer:{en*,es}, group?}`
  - `banner`: `{placement, title?, subtitle?, buttonLabel?, link?, image?, mobileImage?}` (`link` = `/path` or `https://…`; images https only)
  - `gallery`: `{image, caption?, group?}`
  - `job`: `{title:{en*,es}, description?, location?, applyEmail?, applyUrl?, closesAt?}` (needs an email or a link)
  `PATCH` with `data` replaces the whole content; `{active:false}` hides it. Raw HTML in any text is refused (422).
- **Messages** — `GET /admin/messages?handled=&page=` (includes `unhandled` count for a badge), `PATCH /admin/messages/:id {handled}`. New messages also email the shop's notification address.
- **Reviews** — `GET /admin/reviews?status=pending|approved|rejected&page=` (includes `pending` count), `PATCH /admin/reviews/:id {status, shopReply?}`, `DELETE /admin/reviews/:id`.

---

## 10. Still to confirm (blocks nothing in week 1)

Tax rules · shipping approach and package data · fabric selling units per category · service prices, hours and deposit rules · loyalty points rules · review rules · staff roles · official phone/WhatsApp numbers · category grouping · Clover Hosted Checkout enabled.

### 9h. Admin: blog and newsletter (owner, manager; blog posts also staff)
- **Blog posts** use the content endpoints with kind `post`: `GET/POST /admin/content/post`, `PATCH/DELETE /admin/content/post/:id`. Create body `{key, data:{title{en,es?}, excerpt?, body?, coverImage?, author?, tags?[]}, active?, startsAt?, endsAt?}`. `key` is the web address (lowercase letters, numbers, hyphens). `startsAt` is the publish date and schedules a post for later.
- `GET /admin/subscribers?status=&q=&page=&limit=` → `{items:[{id,email,status,language,source,confirmedAt,unsubscribedAt,createdAt}],page,limit,total,counts:{pending,confirmed,unsubscribed}}`. Add `&format=csv` to download every match as a spreadsheet file (recorded in the audit log). `DELETE /admin/subscribers/:id` erases a person.
- **Newsletters (campaigns):** `GET /admin/campaigns` · `POST /admin/campaigns {subject{en,es?}, body{en,es?}}` creates a draft (Markdown body: paragraphs, `# heading`, `**bold**`, `*italic*`, `- lists`, `[text](https://link)`; no raw HTML). `GET/PATCH/DELETE /admin/campaigns/:id` (edit only while a draft; 409 `NOT_EDITABLE` after). `POST /admin/campaigns/:id/test {email?, language?}` sends one `[TEST]` copy (default: to yourself). `POST /admin/campaigns/:id/send` → 202, starts sending to all **confirmed** subscribers, each in their own language (English if that language is missing). `POST /admin/campaigns/:id/cancel` stops a campaign being sent. Status is `draft`, `sending`, `sent` or `cancelled`, with `sent`, `failed` and `skipped` counts. Needs the English subject and body; the newsletter must be switched on in Settings.
- Emails go out in small batches (25 per run, paced for the email provider's speed limit) by `GET /jobs/newsletter` (call every minute). Starting a send also kicks off the first batch. People who unsubscribe mid-send are skipped.
- Settings section `newsletter`: `{enabled, confirmedByClient, welcomeCouponEnabled, welcomePercent, welcomeMinSubtotalCents, welcomeValidDays}`. All start OFF/placeholder until the client decides the welcome offer.

### 9i. Admin: dashboard, reports and audit log
All GET, signed-in staff. Money is whole US cents. Dates are the shop's own calendar days (`YYYY-MM-DD`, both ends included, shop time zone from settings); the default range is the last 30 days. Ranges over two years are refused (422).
- `GET /admin/dashboard` (any staff) → `{generatedAt, timezone, today, needsAttention:{ordersToShip, bookingsPending, reviewsPending, messagesUnhandled, lowStock, outOfStock}, lowStockProducts:[{id,name,slug,stock,lowStockThreshold}], bookings:{today,next7Days}, recentOrders:[{number,email,totalCents,paymentStatus,fulfilmentStatus,paidAt}], sales, customers, subscribers}`. `sales`, `customers` and `subscribers` are `null` unless the user is owner or manager; `sales` = `{today,last7Days,last30Days}` each `{orders,grossCents,refundedCents,netCents,averageOrderCents}`.
- `GET /admin/reports/sales?from=&to=&group=day|week|month` (owner, manager) → `{from,to,group,timezone,totals:{orders,grossCents,refundedCents,netCents,taxCents,shippingCents,discountCents,averageOrderCents}, series:[{period,orders,grossCents,refundedCents,netCents,taxCents,shippingCents,discountCents}]}`. `day` fills quiet days with zeros (good for charts); weeks start on Monday and are labelled by their first day; months are `YYYY-MM`. **Definitions:** only paid orders count, on the day payment arrived; gross = what customers paid (items - discounts + shipping + tax); net = gross - refunds; refunds are shown against the order's paid day.
- `GET /admin/reports/products?from=&to=&limit=10` (owner, manager) → `{products:[{productId,name,units,orders,revenueCents}]}`, best sellers first. Revenue is item price x quantity before order-wide coupon or points discounts.
- `GET /admin/reports/orders?from=&to=` (owner, manager) → a CSV download of paid orders (order number, paid date, email, items, subtotal, discount, points discount, shipping, tax, total, refunded, net, statuses, coupon) for the accountant. Recorded in the audit log.
- `GET /admin/audit?actor=&action=&entity=&entityId=&from=&to=&page=&limit=` (owner, manager) → `{items:[{id,at,actor,action,entity,entityId,before,after,ip}],page,limit,total}`, newest first. `actor` and `action` match the start of the text (e.g. `action=order.`). `from`/`to` are timestamps (`2026-12-01T00:00:00Z`). Entries can never be edited or deleted.

### 9j. Admin: product import from a spreadsheet (CSV)
For loading the shop's existing catalogue. Staff who can edit products (owner, manager, staff).
- `GET /admin/products/import/template` → downloads `product-import-template.csv` with the right columns and two example products (one with variants). The admin screen should offer this as "Download template".
- `POST /admin/products/import` (CSRF) body `{ csv: "<the whole file's text>", dryRun?: true, onExisting?: "skip"|"update" }`. The frontend reads the chosen file in the browser (`await file.text()`) and sends the text. Max about 1.5 MB and 500 product rows per file.
  - **`dryRun` is true unless you send false.** A dry run saves nothing and returns `{dryRun:true, ok, summary:{rows,create,update,skip,problems}, issues:[{row,column,message}], plan:[{row,slug,action:"create"|"update"|"skip",name,variants}]}`. Show the issues as a table (spreadsheet row number, column, what is wrong) and only enable "Import" when `ok` is true.
  - `dryRun:false` saves, **all or nothing**: if any row has a problem, nothing is saved and you get 422 `IMPORT_INVALID` with the same `issues`. On success: 201 `{created, updated, summary, plan}`.
  - `onExisting:"skip"` (default) leaves products whose slug already exists untouched. `"update"` changes them using only the cells that are filled in (blank = leave as is); their variants are matched by option values so carts and old orders keep working; new variants are added, none are removed.
- **Columns** (header names exactly): `slug, name_en, name_es, description_en, description_es, category, status, price, compare_at_price, sold_by, unit_label_en, unit_label_es, min_quantity, quantity_step, track_stock, stock, low_stock_threshold, stock_mode, lead_time_days, badges, weight_ounces, images, variant_options, variant_price, variant_stock`. Unknown columns are refused.
  - `slug` is made from `name_en` if blank. `category` is an existing category's slug or English name. `status` defaults to **draft** (nothing goes live by accident). `price` and `compare_at_price` are dollars (`45` or `45.50`, no `$`). `track_stock` is yes/no. `badges` and `images` are separated with `;` (images must be `https://` links; the import does not download pictures). `sold_by`: yard, set, unit, roll, piece. `stock_mode`: ready_stock, preorder, made_to_order.
  - **Variants:** put each variant on its own row, `variant_options` like `Size=M;Color=White`, with `variant_price` (optional) and `variant_stock`. The first row carries the product details; extra variant rows underneath leave every product column empty. All variants of one product must use the same option names.

### 9k. Admin: Spanish suggestions (owner, manager, staff)
Machine-written **drafts** to speed up the Spanish side of the site. Nothing is ever saved or published by these endpoints: a person reads each draft, fixes it, and saves it with the normal edit form. Off until `TRANSLATION_PROVIDER=deepl` (with `DEEPL_API_KEY`) is set; then `suggestionsEnabled` is true. Texts are sent to the translation service (DeepL) only when staff press the button.
- `GET /admin/translations/missing` → counts `{suggestionsEnabled, products, categories, content:{page,post,faq,banner,gallery,job}}`: how many items have English text but no Spanish.
- `GET /admin/translations/missing?type=products|categories|content&kind=<content kind, only for type=content>&page=&limit=` → `{suggestionsEnabled,page,limit,total,items:[{id,slug,label,fields:[{path,en}]}]}`. `path` is the field (`name`, `description`, `unitLabel`; for content `data.title`, `data.body`, ...).
- `POST /admin/translate` (CSRF) `{items:[{key,text}]}` (1 to 20 items, up to 5,000 characters each and 20,000 in all, keys unique) → `{provider, isDraft:true, drafts:[{key,text}]}` in the same order. 60 requests per hour per staff member. Errors: 503 `TRANSLATION_OFF` (not switched on), 503 `TRANSLATION_QUOTA` (service limit used up), 502 `TRANSLATION_FAILED` (service problem; try again).
- **Saving a Spanish text:** the edit endpoints replace a whole text object, so send **both** languages, e.g. `PATCH /admin/products/:id {"description": {"en": "<current English>", "es": "<reviewed Spanish>"}}`. For content items send the complete `data` object with the Spanish added.
- Suggested workflow for the admin screen: a "Needs Spanish" page that shows the counts, lists items, has a "Suggest Spanish" button that fills the Spanish boxes with drafts marked "draft, please review", and a Save button the staff member presses.
- Brand names, fabric names and measurements often need fixing by hand, and a native Spanish speaker should review the main pages before launch.

### 9l. Admin: two-step sign-in (authenticator app)
Optional for every staff member (owner, manager, staff, support); customers do not have it. Works with Google Authenticator, Microsoft Authenticator, Authy, 1Password and similar. Nothing is sent to an outside service.

**Changed login flow (staff only).** `POST /admin/auth/login {email,password}`:
- Two-step OFF → `200 {user}` and you are signed in (as before).
- Two-step ON → `200 {twoFactorRequired:true, challenge}`. **You are not signed in yet.** Show a "Enter the 6-digit code" screen (with a "Use a recovery code instead" link), then call `POST /admin/auth/2fa` (CSRF) with `{challenge, code}` or `{challenge, recoveryCode}` → `200 {user, recoveryCodesLeft?}` and the session cookie is set. `challenge` is valid 5 minutes; after that start again from the password step (401 `CHALLENGE_EXPIRED`). Wrong code → 401 `INVALID_CODE`. Maximum 6 wrong tries per person per 15 minutes (then 429). An authenticator code works only once; a recovery code is deleted when used. When `recoveryCodesLeft` is low (3 or fewer), tell the person to make new codes.

**Setting it up (signed-in staff, all need CSRF):**
1. `GET /admin/2fa` → `{enabled, enabledAt, recoveryCodesLeft}`. (`GET /admin/auth/me` also has `user.twoFactorEnabled`.)
2. `POST /admin/2fa/setup {password}` → `{secret, otpauthUrl}`. Draw `otpauthUrl` as a QR code **in the browser** (use a QR library; never paste it into an online QR website) and also show `secret` as text for typing by hand. Nothing is on yet. Wrong password → 401 `INVALID_PASSWORD`.
3. `POST /admin/2fa/enable {code}` (the 6 digits the app now shows) → `{enabled:true, recoveryCodes:[8 codes like "K7M2P-9XQ4D"]}`. **The recovery codes are shown only this once**: make the person save or print them before leaving the screen. Wrong code → 422 `INVALID_CODE`.
4. `POST /admin/2fa/disable {password, code | recoveryCode}` → `{enabled:false}`.
5. `POST /admin/2fa/recovery-codes {password, code}` → `{recoveryCodes:[8 new]}`; the old ones stop working.

**Lost phone and codes:** the owner calls `POST /admin/staff/:id/2fa-reset` (owner only, CSRF) → `{ok:true}`: that person's two-step sign-in is switched off and they are signed out everywhere; they sign in with their password and can set it up again. The owner's own lost phone needs a recovery code, so owners must keep theirs safe. Setup, enable, disable, reset and each recovery-code sign-in are written to the audit log (`auth.2fa_*`).


### 9m. Live USPS shipping prices (v0.15)

- Off by default. Two switches must both be on: server env `SHIPPING_PROVIDER=usps` (or `mock` for local testing) and the admin setting `shipping.live.enabled = true`.
- Only US destinations with a 5-digit ZIP (`postalCode`, "12345-6789" also fine) get live prices. Other countries, a missing ZIP, parcels over 70 lb, or any USPS failure fall back to the flat-rate table automatically, so checkout never breaks.
- When live, `POST /checkout/shipping-rates` returns one option per service, with ids like `usps:USPS_GROUND_ADVANTAGE` and `usps:PRIORITY_MAIL` (instead of `zone:us`). `pickup` is unchanged. The frontend must not hard-code rate ids; send back the id it was given. Free-shipping rules apply to the cheapest live option.
- Prices are cached on the server for 10 minutes per destination and weight.
- Admin setting `shipping.live` (saved with the rest of the `shipping` section, which is always sent whole): `{ enabled, originPostalCode: "20912", package: { lengthIn, widthIn, heightIn }, services: [{ mailClass: "USPS_GROUND_ADVANTAGE"|"PRIORITY_MAIL", label, estimatedDays }], markupCents }`. `shipping.live` is now required when saving the shipping section, so the admin form must load the current settings and send them back with the changes.
- Status: the USPS response parsing is not yet tested against the real USPS service (needs the client's USPS developer credentials). Test once with real credentials before enabling.


### 9n. Moving images from the old site (v0.16)

`POST /admin/media/import-old-images` (staff who can edit the catalogue; CSRF needed) body `{ "urls": ["https://mcdorisfashion.com/images/pro_all/hot_item1.jpg", ...] }`, 1 to 10 links per call. Response `{ results: [{ from, to, error }] }`: `to` is the new link on our own storage (use it in the product import CSV `images` column or on a product); `error` says why one image failed, without stopping the others. Only https links on mcdorisfashion.com are accepted; only real JPEG, PNG or WebP files up to 10 MB. Old-site folders: product photos `/images/pro_all/`, homepage slider `/images/bg/`. Errors: 503 `UPLOADS_NOT_CONFIGURED` when the image storage token is missing.


### 9o. Fabric items, stock alerts, returns (v0.17)

Each fabric colour/design is its own product (for example "MIKA White 110") inside a category. Products with sizes (bras) can still use variants.

- **Product code:** optional `code` on a product (the number on the item, e.g. "7385"). Send it on create/update (`null` clears it). It is returned on admin and public products, and the admin product search (`q`) matches it.
- **Duplicate:** `POST /admin/products/:id/duplicate` body `{ name: { en, es? }, code?, image?, stock? }` → 201 `{ product }`. Copies description, category, price, unit, minimum yards, step, weight, etc. The copy is a **draft** with its own stock (`stock`, default 0), no reviews or views, and a new web address made from the name. `image` replaces the copied photos. Sizes/colours are copied with stock 0. Staff who can edit the catalogue only.
- **Out-of-stock alerts:** when a paid order brings an item to its low-stock level or to zero, the shop's notification email gets one message (not one per sale). Admin products carry `stockAlertLevel: "ok"|"low"|"out"`. Items that count stock and are "ready stock" only. For products with sizes/colours only "out" (every size gone) alerts. The website already shows sold-out items as `out_of_stock`.
- **Put goods back in stock (returns):**
  - `GET /admin/orders/:number/restock` → `{ items: [{ product, variantId, sold, canPutBack }] }`.
  - `POST /admin/orders/:number/restock` body `{ items: [{ product, variantId?, quantity }], note }` (owner, manager). Works for part of an order. Cannot put back more than was sold in total (422 with the amount still possible), so repeating a request cannot inflate stock. Changes stock only; record any refund separately with `POST /admin/orders/:number/refund`.
  - A full refund with `restock: true` now puts back only what was not already returned.
- **Colour limit:** one option (e.g. Colour) can now have up to 100 values (was 30).


### 9p. Pay with Zelle, alert contacts, client answers (v0.18)

- **Pay with Zelle:** `GET /settings` now has `payments: { zelle: boolean }`. Show a "Pay with Zelle" choice at checkout only when it is true. `POST /checkout/orders` accepts `paymentMethod: "card" | "zelle"` (default `"card"`).
  - Card: unchanged, response `{ order, payment: { method: "card", redirectUrl } }`.
  - Zelle: response 201 `{ order: { number, statusToken }, payment: { method: "zelle", zelle: { recipient, instructions, amount: { amount, currency }, reference, holdHours } } }`. Show these on the confirmation page: send `amount` to `recipient` with `reference` (the order number) in the note. The customer also gets an email with the same details. No redirect.
  - The items are held for `holdHours` (default 48). If the money does not arrive, the hold expires and the stock is released, like an unpaid card order. Error `422 PAYMENT_METHOD_UNAVAILABLE` when Zelle is switched off.
  - Staff: `POST /admin/orders/:number/mark-paid` body `{ reference?, note? }` (owner and manager) once the money is in the bank. The order then behaves like a paid card order (stock confirmed, emails and texts). Errors: `409 NOT_MANUAL` for card orders, `409 ALREADY_PAID`. If the hold had expired the stock is taken again, and the order is flagged `stock_conflict` if it is gone.
  - Admin settings: new section `payments: { zelle: { enabled, recipient, instructions, holdHours } }`, saved whole like the others.
- **Alert contacts:** `store.alertEmails` (up to 5) and `store.alertPhones` (up to 5, e.g. "+12025550100") are added to the settings. New-order, Zelle-order and stock alerts go to `notificationEmail` plus all `alertEmails`; stock alerts also go by text to `alertPhones` when texts are switched on. The low-stock level is per product (`lowStockThreshold`).
- **Starting values now set from the client's answers:** 6% Maryland sales tax on products (tax is on the items only; `tax.taxShipping` is false, to be confirmed), free US shipping over $300, live USPS prices switched on in the settings (needs the server's `SHIPPING_PROVIDER` and USPS credentials), shipping from ZIP 20912, opening hours Mon-Fri 10am-6pm and Sat 10am-5pm, closed Sunday, Christmas, New Year and Thanksgiving (dates in `booking.closedDates`, to be extended each year), 48 hour cancellation, English only (`languages: ["en"]`), phone +1 202 413 8520, WhatsApp +1 240 940 9615. These are the starting values for a fresh database; an already-saved setting is not overwritten.
- **Consultancy services:** `npm run seed:services` adds Consultancy 30 min ($35), 1 hour ($65), 1.5 hours ($125), 2 hours ($185) and WhatsApp measurements ($35 per person). Payment is in the shop.

- **Item number in the product spreadsheet (v0.18):** the CSV has a new optional `code` column right after `slug` (the number on the item, up to 40 characters). Files made with the old template still import, because columns are read by their header names. Download the new template again to get the column.


### 9q. Pay with PayPal (v0.19)

- **Show the button:** `GET /settings/public` now has `payments: { zelle: boolean, paypal: boolean }`. Show "Pay with PayPal" only when `paypal` is true. Admin settings `payments.paypal: { enabled }` (saved whole with the section).
- **Start:** `POST /checkout/orders` with `paymentMethod: "paypal"` → 201 `{ order, payment: { method: "paypal", redirectUrl } }`. Send the customer to `redirectUrl` (PayPal's own page). Items are held like an unpaid card order. Error `422 PAYMENT_METHOD_UNAVAILABLE` when PayPal is off.
- **Coming back:** PayPal sends the customer to `/order/confirmation?paypal=1&order=NUMBER&token=PAYPALTOKEN` after approving, or `/order/confirmation?paypal=cancelled&order=NUMBER` if they cancel. On `paypal=1` the page **must call** `POST /payments/paypal/capture` body `{ order, token }` (CSRF needed). Response `{ status: "paid" | "pending" | "failed" | "review" }`:
  - `paid`: show the normal confirmation.
  - `pending`: PayPal is still checking the payment; say "payment is being confirmed", the order updates by itself.
  - `failed`: payment did not go through; offer to try again.
  - `review`: amount or details did not match; the order is flagged for staff and not marked paid. Tell the customer we will contact them.
  Calling it twice is safe.
- **Safety:** the server checks that the captured amount equals the order total, is in USD, and belongs to this order before marking it paid. A PayPal webhook (`/webhooks/paypal`) also confirms payments if the customer closes the page early.
- **Refunds:** done in the PayPal dashboard (then record with `POST /admin/orders/:number/refund`). PayPal money goes to the client's PayPal account, not Clover.


### 9r. Clover stock sync (v0.21, admin only)

Clover is the master for stock. Linked products have their `stock` copied from Clover every few minutes, and online sales and returns are sent to Clover. Nothing changes for the shop front. All calls need staff sign-in; roles: owner and manager (connect/disconnect: owner only).

- `GET /admin/clover`: status. `available:false` means the feature is off on this server: hide the screens. Fields: `connected`, `needsReconnect`, `enabled`, `lastSyncAt`, `lastError`, `lastSummary`, `linkedProducts`, `pendingUpdates`, `failedUpdates`. No keys or tokens are ever returned.
- `POST /admin/clover/connect` (owner): returns `{ url }`. Send the browser there. Clover asks the shop owner to approve, then sends her to the server, which saves the connection and redirects the browser to `/admin/settings/clover?clover=connected` (or `?clover=error`). **Frontend: build that page** (it only needs to show the result and reload status).
- `POST /admin/clover/disconnect` (owner): forgets the connection and turns the sync off.
- `PATCH /admin/clover` `{ enabled }`: turn the sync on/off. Turning on needs a connection.
- `POST /admin/clover/sync` `{ dryRun? }`: run now. With `dryRun: true` nothing is written: it returns what *would* link and which website stock counts *would be replaced* by Clover's. Show this as a "Preview" and ask for confirmation before the first real sync. Answer `{ summary }`.
- `GET /admin/clover/unmatched`: `willLinkNextSync`, `products` (no Clover item), `items` (Clover items with no product), `ambiguous` (several possible matches), `notSynced` (products with sizes/colours, pre-order, or no stock counting; with a `reason`), `linked`.
- `POST /admin/clover/link` `{ productId, itemId }` links by hand; `itemId: null` removes the link.
- Matching is automatic: product `code` against Clover's code/SKU first, then the exact name (ignoring capitals and spacing). Unclear cases are never guessed; they appear under `ambiguous`/`products`/`items` for a person.
- Product responses (admin) now include `clover: { itemId, linkedAt, linkedBy } | null`. While a product is linked and the sync is on, editing its `stock` returns `409 STOCK_MANAGED_BY_CLOVER`: show "Change the count in Clover". Other fields stay editable.
- Errors: `409 NOT_CONNECTED`, `409 BUSY` (a sync is running), `502 CLOVER_UNAVAILABLE`, `404 NOT_AVAILABLE`.

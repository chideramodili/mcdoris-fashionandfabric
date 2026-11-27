# SMS, WhatsApp and cart reminders — setup guide

## What is sent
| Event | Email | SMS | WhatsApp |
|---|---|---|---|
| Order paid | yes | if the customer ticked "text me" | same |
| Order shipped / ready for pickup | yes | same | same |
| Booking confirmed | yes | same | same |
| Booking reminder (24 h before) | yes | same | same |
| Forgotten cart | yes, only to people who agreed to updates | no | no |

Customers must tick a box ("Text me updates" / "WhatsApp me updates") and give a valid phone number. Nothing is sent to anyone who did not.
Staff entering a phone booking may tick the same options when the customer agreed.

## Turning it on (all three steps are needed)
1. Create a Twilio account. Buy a US number (SMS), and apply for a WhatsApp sender (Meta business verification can take days; start now).
2. Put the values in the server environment (see `.env.example`): `MESSAGING_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` or `TWILIO_SMS_FROM`, `TWILIO_WHATSAPP_FROM`, and the four `TWILIO_WA_TEMPLATE_*` content IDs.
3. Admin → Settings → `messaging`: switch `smsEnabled` / `whatsappEnabled` on. (Until then the checkout and booking forms should not show the boxes: read `messaging` from `GET /settings/public`.)

US SMS needs carrier registration (A2P 10DLC) through Twilio before messages are reliably delivered. Twilio handles "STOP" replies itself; blocked numbers are logged as failed.

## WhatsApp templates (submit these to Meta through Twilio Content Editor)
WhatsApp only allows free text inside 24 hours of the customer writing to you, so each message type needs a pre-approved template. Category: **Utility**. If a template ID is missing in the environment, that WhatsApp message is simply not sent. The wording and variable order below must match exactly (the code fills `{{1}}`, `{{2}}`, `{{3}}` in this order).

**order_confirmed** (`TWILIO_WA_TEMPLATE_ORDER_CONFIRMED`)
- EN: `Thank you! Order {{1}} is confirmed. Total {{2}}. Track it: {{3}}`
- ES: `¡Gracias! Su pedido {{1}} está confirmado. Total {{2}}. Seguimiento: {{3}}`

**order_shipped** (`TWILIO_WA_TEMPLATE_ORDER_SHIPPED`)
- EN: `Your order {{1}} is on its way. Tracking: {{2}}. Details: {{3}}`
- ES: `Su pedido {{1}} está en camino. Seguimiento: {{2}}. Detalles: {{3}}`

**booking_confirmed** (`TWILIO_WA_TEMPLATE_BOOKING_CONFIRMED`)
- EN: `Your {{1}} booking is confirmed for {{2}}. Booking number {{3}}.`
- ES: `Su cita de {{1}} está confirmada para {{2}}. Número de cita {{3}}.`

**booking_reminder** (`TWILIO_WA_TEMPLATE_BOOKING_REMINDER`)
- EN: `Reminder: your {{1}} appointment is on {{2}}.`
- ES: `Recordatorio: su cita de {{1}} es el {{2}}.`

Note: the code sends one content ID per event. Twilio lets a Content Template carry both languages; create one template per event with English and Spanish versions and use that ID. Which language is used follows the customer's language.

## Cart reminders
Off by default. Admin → Settings → `abandonedCart`: `enabled`, `delayHours` (first reminder after this long idle), `maxReminders` (1 or 2), `secondDelayHours`, and an optional `couponCode` (create the coupon first under Coupons, e.g. 10% with a minimum spend).
Only customers who agreed to marketing get a reminder: signed-in customers with "marketing consent" on and a verified email, or guests who ticked the marketing box at checkout. Every email has an unsubscribe link (and the one-click header mail programs expect). The frontend needs a page at `/unsubscribe?token=…` that calls `POST /api/v1/marketing/unsubscribe` with `{ token }`.
Needs an hourly scheduler calling `GET /api/v1/jobs/abandoned-carts` with `Authorization: Bearer <CRON_SECRET>`.

## Newsletter sending (email)

Needs a scheduler calling `GET /api/v1/jobs/newsletter` every minute with `Authorization: Bearer <CRON_SECRET>`. It sends 25 emails per run, spaced to stay under the email provider's speed limit (Resend allows about 2 per second), so a list of 1,000 people takes about 40 minutes. Vercel's free plan only allows daily scheduled calls: use a free external scheduler (for example cron-job.org) for this job, or the Vercel Pro plan. Every email carries an unsubscribe link and the one-click unsubscribe header.

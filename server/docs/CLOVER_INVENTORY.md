# Clover stock sync: how it works and how to set it up

**Clover is the master.** The shop's Clover count wins. The website copies it every 5 minutes. When something is sold online (or a return is put back in stock), the website tells Clover too, so the shop's POS stays right.

## What gets synced
- Products that count stock, are "ready stock", and have no sizes/colours (variants). Everything else is listed as "not synced" in admin, with the reason.
- Website product ↔ Clover item is matched by **number** (the product's `code` against Clover's code or SKU), then by **exact name**. Unclear matches are never guessed: a person links them by hand in admin.
- Clover's stock notifications do not cover every sale made at the counter, so the site **asks Clover for its counts on a timer** (the `clover-sync` job) rather than waiting to be told.
- Sales made online are queued and retried (up to 10 times, longer waits each time), so a Clover outage never loses one. While a sale is waiting, the sync leaves that product alone so it cannot overwrite the sale.

## Switching it on safely
1. Connect Clover (below).
2. In admin run **Preview** (`POST /admin/clover/sync {"dryRun": true}`). Check the list: which products would link, and which website counts would be replaced.
3. Fix anything wrong (link by hand, or give products the right `code`/name).
4. Switch on (`PATCH /admin/clover {"enabled": true}`). The first real sync replaces website counts with Clover's for linked products.

## Server settings (`.env`)
| Setting | Meaning |
|---|---|
| `CLOVER_INVENTORY_PROVIDER` | `none` (off), `mock` (fake, local testing), `clover` |
| `CLOVER_ENV` | `sandbox` or `production` (already used for payments) |
| `CLOVER_APP_ID`, `CLOVER_APP_SECRET` | from the Clover app (the real shop connection) |
| `CLOVER_REST_TOKEN` + `CLOVER_MERCHANT_ID` | **sandbox testing only**: a test API token instead of the Connect button. Refused in production. |

Also call `GET /api/v1/jobs/clover-sync` every **5 minutes** with `Authorization: Bearer <CRON_SECRET>`.

## Sandbox test (fastest way, no app needed)
1. In the sandbox developer dashboard open **Test Merchants** → launch the test merchant's dashboard → **Settings → View all settings → API tokens** → **Create new token**, tick the inventory permissions (read and write items/stock), create it, copy it.
2. `.env`: `CLOVER_INVENTORY_PROVIDER=clover`, `CLOVER_ENV=sandbox`, `CLOVER_MERCHANT_ID=<your test merchant id>`, `CLOVER_REST_TOKEN=<token>`.
3. In the test merchant's Clover inventory add a few items (with stock counts), and on the website give matching products the same name or code.
4. Run Preview, then switch on, then place a test order and watch the Clover count drop.

## Real shop (production)
Clover only lets a website read and change a shop's inventory through an **app that the shop owner approves**:
1. In the Clover developer dashboard create a **private app** (web). Set the **redirect/callback URL** to `https://<your domain>/api/v1/clover/callback`, give it **inventory read and write** permission, and copy the App ID and App Secret into `.env`.
2. Build and test in sandbox first, then create the app in production and **submit it for Clover's approval** (this can take days: start early).
3. The shop owner signs in to the admin and clicks **Connect Clover**, then approves the app on Clover's page. The site stores the tokens encrypted and renews them by itself. If Clover ever rejects the connection, status shows `needsReconnect`; she clicks Connect again.

## Things to know
- The first time the owner connects, Clover shows its normal approval page; the site never sees her password.
- Only one sync runs at a time. Quantities can be fractions (part yards).
- Changing a linked product's stock by hand on the website is refused (it would be overwritten). Change it in Clover.
- Not built yet: products with sizes/colours, and Clover's instant notifications (the 5-minute timer covers it).
- Not yet verified against the real Clover API: item list/stock field names, POST vs PUT for the stock update (the code tries one, then the other), and the OAuth token exchange. A sandbox run will confirm.

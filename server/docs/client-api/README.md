# McDoris API client (TypeScript)

Everything the frontend needs to talk to the backend, fully typed. Copy this whole folder into the frontend, for example `client/src/api/`. No packages to install: it uses the browser's `fetch`.

| File | What it is |
|---|---|
| `index.ts` | Import everything from here: `import { api, call, ApiError } from "./api"` |
| `api.ts` | Friendly functions for the storefront (`api.cart.add(...)`, `api.checkout.placeOrder(...)`) |
| `client.ts` | The engine: sends cookies, handles the security token (CSRF), turns errors into `ApiError` |
| `types.generated.ts` | **Generated from the backend. Never edit by hand.** Every endpoint's inputs and outputs |
| `domain.ts` | A few hand-written shapes (pages, posts, FAQs, banners, categories) |
| `money.ts` | `formatMoney({amount, currency})` and `dollarsToCents` |

## 1. Connect it to the backend (once)

The website and the API must be on the same address, because the login and cart use cookies. In production that is one domain, with the API at `/api/v1`. While developing, make your dev server forward `/api` to the backend.

**Vite** (`vite.config.ts`):
```ts
export default defineConfig({
  server: { proxy: { "/api": "http://localhost:3000" } },
});
```
**Create React App:** add `"proxy": "http://localhost:3000"` to `package.json`.

Then, in the **backend's** `.env`, set `APP_URL` to the address the frontend runs on while developing (for example `APP_URL=http://localhost:5173`). The backend refuses writes that come from any other address. Restart the backend after changing it.

If you ever need a different address or language: `configureApi({ baseUrl: "/api/v1", lang: "en" })` (call it once at startup).

## 2. Use it

```ts
import { api, ApiError, formatMoney } from "./api";

const { items } = await api.catalogue.products({ category: "mikado", sort: "price_asc", page: 1 });
const product = await api.catalogue.product("mika-white-110");
await api.cart.add(product.id, 2.5);          // yards can be fractions when the product allows it
const cart = await api.cart.get();
formatMoney(cart.totals.total);               // "$113.75"
```

Not everything has a friendly name. Any endpoint in `docs/API_REFERENCE.md` can be called directly, and your editor suggests the path, the fields and the answer:
```ts
import { call } from "./api";
const orders = await call("GET /admin/orders", { query: { page: 1, orderStatus: "confirmed" } });
await call("PATCH /admin/products/:id", { params: { id }, body: { priceCents: 5000 } });
```
All admin screens use `call(...)`. Admin calls need the staff sign-in first: `call("POST /admin/auth/login", { body: { email, password } })`.

## 3. Errors

Every failed call throws an `ApiError` with `status`, `code`, a plain-language `message`, and, for form mistakes, `fields`:
```ts
try {
  await api.auth.register({ name, email, password });
} catch (e) {
  if (e instanceof ApiError) {
    setFieldErrors(e.fields ?? {});   // { email: "Invalid email", password: "..." } : show next to the inputs
    setFormError(e.message);
  }
}
```
Useful codes: `OUT_OF_STOCK` (409), `VALIDATION_ERROR` (422), `UNAUTHENTICATED` (401, send to sign-in), `RATE_LIMITED` (429, wait `e.retryAfterSeconds`), `NETWORK_ERROR` (status 0, no connection).

## 4. Flows that need care

- **After every sign-in or registration:** call `api.cart.merge()` so the guest cart joins the account.
- **Never calculate prices in the browser.** Show what `api.checkout.quote(...)` returns. Money is whole cents.
- **Checkout:** `shippingRates` → `quote` → `placeOrder`. For card or PayPal the reply has `payment.redirectUrl`. **Before redirecting, save `order.number` and `order.statusToken`** (localStorage). The payment page sends the customer back to `/order/confirmation`; read them back and poll `api.orders.status(number, token)` until `paymentStatus` is `"paid"`.
- **PayPal return:** PayPal comes back to `/order/confirmation?paypal=1&order=NUMBER&token=XYZ`. On that page call `api.checkout.capturePaypal(order, token)`; the answer `status` is `paid`, `pending`, `failed` or `review` (see section 9q in `docs/API_CONTRACT.md`). If the customer cancels you land on `?paypal=cancelled&order=NUMBER`.
- **Language:** names and descriptions come back in the language set with `configureApi({ lang })`.
- **Show optional features only when switched on:** read `api.content.settings()` (for example `payments.paypal`, `messaging.smsEnabled`, `newsletter.enabled`).

## 5. When the backend changes

`types.generated.ts` is rebuilt from the backend whenever it changes. Replace that file (and `api.ts` if new friendly functions were added) with the new copy; TypeScript then shows exactly which screens need updating.

import { call } from "./client";
import type { Body, Endpoints, Res } from "./types.generated";

type Query<E extends keyof Endpoints> = Endpoints[E]["query"];

/**
 * Friendly names for the calls the storefront uses most. Each one is just `call(...)` underneath, so anything not
 * listed here can still be called with `call("METHOD /path", ...)` (see docs/API_REFERENCE.md for every endpoint).
 */
export const api = {
  auth: {
    register: (body: Body<"POST /auth/register">) => call("POST /auth/register", { body }),
    /** Returns { user } or, for staff with two-step sign-in, { twoFactorRequired, challenge }. After a successful sign-in call cart.merge(). */
    login: (body: Body<"POST /auth/login">) => call("POST /auth/login", { body }),
    logout: () => call("POST /auth/logout"),
    me: () => call("GET /auth/me"),
    verifyEmail: (token: string) => call("POST /auth/verify-email", { body: { token } }),
    forgotPassword: (email: string) => call("POST /auth/forgot-password", { body: { email } }),
    resetPassword: (token: string, newPassword: string) => call("POST /auth/reset-password", { body: { token, newPassword } }),
  },

  catalogue: {
    products: (query?: Query<"GET /products">) => call("GET /products", { query }),
    product: (slug: string) => call("GET /products/:slug", { params: { slug } }),
    related: (slug: string) => call("GET /products/:slug/related", { params: { slug } }),
    /** For wishlist / recently viewed: fetch cards for a list of product ids. */
    byIds: (ids: string[]) => call("POST /products/by-ids", { body: { ids } }),
    categories: () => call("GET /categories"),
    category: (slug: string) => call("GET /categories/:slug", { params: { slug } }),
    reviews: (slug: string, query?: Query<"GET /products/:slug/reviews">) => call("GET /products/:slug/reviews", { params: { slug }, query }),
    writeReview: (slug: string, body: Body<"POST /products/:slug/reviews">) => call("POST /products/:slug/reviews", { params: { slug }, body }),
  },

  cart: {
    get: () => call("GET /cart"),
    add: (productId: string, quantity: number, variantId?: string) => call("POST /cart/items", { body: { productId, quantity, variantId } }),
    setQuantity: (itemId: string, quantity: number) => call("PATCH /cart/items/:itemId", { params: { itemId }, body: { quantity } }),
    remove: (itemId: string) => call("DELETE /cart/items/:itemId", { params: { itemId } }),
    applyCoupon: (code: string) => call("POST /cart/coupon", { body: { code } }),
    removeCoupon: () => call("DELETE /cart/coupon"),
    /** Call right after every sign-in or registration so the guest cart moves into the account. */
    merge: () => call("POST /cart/merge"),
  },

  checkout: {
    shippingRates: (body: Body<"POST /checkout/shipping-rates">) => call("POST /checkout/shipping-rates", { body }),
    /** Totals worked out by the server. Never calculate prices in the browser. */
    quote: (body: Body<"POST /checkout/quote">) => call("POST /checkout/quote", { body }),
    /**
     * Places the order. For card/PayPal the answer has payment.redirectUrl: save order.number and order.statusToken
     * (e.g. localStorage) FIRST, then send the customer to that address.
     */
    placeOrder: (body: Body<"POST /checkout/orders">) => call("POST /checkout/orders", { body }),
    /** On the page PayPal sends the customer back to (?paypal=1&order=…&token=…). */
    capturePaypal: (order: string, token: string) => call("POST /payments/paypal/capture", { body: { order, token } }),
  },

  orders: {
    /** Poll this on the confirmation page until paymentStatus is "paid". */
    status: (orderNumber: string, token: string) => call("GET /orders/:orderNumber/status", { params: { orderNumber }, query: { token } }),
    track: (orderNumber: string, email: string) => call("POST /orders/track", { body: { orderNumber, email } }),
  },

  account: {
    profile: () => call("GET /account/profile"),
    updateProfile: (body: Body<"PATCH /account/profile">) => call("PATCH /account/profile", { body }),
    changePassword: (currentPassword: string, newPassword: string) => call("POST /account/change-password", { body: { currentPassword, newPassword } }),
    addresses: () => call("GET /account/addresses"),
    addAddress: (body: Body<"POST /account/addresses">) => call("POST /account/addresses", { body }),
    updateAddress: (id: string, body: Body<"PATCH /account/addresses/:id">) => call("PATCH /account/addresses/:id", { params: { id }, body }),
    removeAddress: (id: string) => call("DELETE /account/addresses/:id", { params: { id } }),
    orders: () => call("GET /account/orders"),
    order: (orderNumber: string) => call("GET /account/orders/:orderNumber", { params: { orderNumber } }),
    bookings: () => call("GET /account/bookings"),
    loyalty: () => call("GET /account/loyalty"),
    wishlist: () => call("GET /account/wishlist"),
    addToWishlist: (productId: string) => call("POST /account/wishlist", { body: { productId } }),
    removeFromWishlist: (productId: string) => call("DELETE /account/wishlist/:productId", { params: { productId } }),
  },

  bookings: {
    services: () => call("GET /services"),
    /** Free times for one service. `from` is a date like 2026-12-20, `days` how many days to show. */
    availability: (slug: string, query?: Query<"GET /services/:slug/availability">) => call("GET /services/:slug/availability", { params: { slug }, query }),
    book: (body: Body<"POST /bookings">) => call("POST /bookings", { body }),
    get: (number: string, token: string) => call("GET /bookings/:number", { params: { number }, query: { token } }),
    cancel: (number: string, token: string) => call("POST /bookings/:number/cancel", { params: { number }, body: { token } }),
  },

  content: {
    settings: () => call("GET /settings/public"),
    faqs: () => call("GET /content/:kind", { params: { kind: "faq" } }),
    banners: () => call("GET /content/:kind", { params: { kind: "banner" } }),
    gallery: () => call("GET /content/:kind", { params: { kind: "gallery" } }),
    jobs: () => call("GET /content/:kind", { params: { kind: "job" } }),
    pages: () => call("GET /pages"),
    page: (slug: string) => call("GET /pages/:slug", { params: { slug } }),
    posts: (query?: Query<"GET /posts">) => call("GET /posts", { query }),
    post: (slug: string) => call("GET /posts/:slug", { params: { slug } }),
    contact: (body: Body<"POST /contact">) => call("POST /contact", { body }),
    subscribe: (email: string) => call("POST /newsletter/subscribe", { body: { email } }),
    confirmSubscription: (token: string) => call("POST /newsletter/confirm", { body: { token } }),
    unsubscribe: (token: string) => call("POST /marketing/unsubscribe", { body: { token } }),
  },
};

// Handy names for the shapes you pass around in components.
export type CurrentUser = Res<"GET /auth/me">["user"];
export type ProductCard = Res<"GET /products">["items"][number];
export type Product = Res<"GET /products/:slug">;
export type Cart = Res<"GET /cart">;
export type PublicSettings = Res<"GET /settings/public">;
export type ShippingRate = Res<"POST /checkout/shipping-rates">["rates"][number];
export type Quote = Res<"POST /checkout/quote">;
export type OrderStatus = Res<"GET /orders/:orderNumber/status">["order"];
export type AccountOrder = Res<"GET /account/orders/:orderNumber">["order"];
export type Address = Res<"GET /account/addresses">["addresses"][number];
export type Service = Res<"GET /services">["services"][number];
export type Booking = Res<"POST /bookings">["booking"];
export type Review = Res<"GET /products/:slug/reviews">["reviews"][number];

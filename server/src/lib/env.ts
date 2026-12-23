import { z } from "zod";

const schema = z
  .object({
    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
    SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
    APP_URL: z.url("APP_URL must be a full URL, e.g. https://mcdorisfashion.com"),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    // Payments. "mock" is for local testing only and is refused in production.
    PAYMENT_PROVIDER: z.enum(["none", "mock", "clover"]).default("mock"), // "none" = no payment system at all (the showcase launch)
    // Online shop (cart, checkout, orders). "off" = the site only shows products and services; every cart/checkout/payment request is refused.
    ONLINE_ORDERING: z.enum(["on", "off"]).default("off"),
    // Adding/editing other staff accounts. "off" (default) = the site has one admin (the owner created by seed:owner) and these routes are refused.
    STAFF_MANAGEMENT: z.enum(["on", "off"]).default("off"),
    CLOVER_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
    CLOVER_MERCHANT_ID: z.string().optional(),
    CLOVER_API_TOKEN: z.string().optional(), // private Ecommerce API token (Hosted Checkout)
    CLOVER_WEBHOOK_SECRET: z.string().optional(), // "Signing Secret" from the Hosted Checkout webhook settings
    // "true" only if Customer Information is enabled in Clover's Hosted Checkout settings (then first/last name are sent too).
    CLOVER_CUSTOMER_INFO_ENABLED: z.enum(["true", "false"]).default("false"),
    // Double-check each approved payment with Clover's API (amount and result) before confirming the order.
    CLOVER_VERIFY_PAYMENTS: z.enum(["true", "false"]).default("true"),

    // Stock sync with Clover (Clover's counts are the master; the website copies them). "none" = off, "mock" = fake Clover for local testing (refused in production).
    CLOVER_INVENTORY_PROVIDER: z.enum(["none", "mock", "clover"]).default("none"),
    CLOVER_APP_ID: z.string().optional(), // from the Clover developer dashboard: the app the shop owner approves once ("Connect Clover")
    CLOVER_APP_SECRET: z.string().optional(),
    CLOVER_MOCK_ITEMS: z.string().optional(), // local testing with the mock only: a JSON list like [{"id":"i1","name":"Mikado White","code":"7385","quantity":12}]
    CLOVER_REST_TOKEN: z.string().optional(), // sandbox shortcut only: a merchant test API token, used instead of the Connect button

    // PayPal (a second way to pay online next to Clover). "none" = off, "mock" = fake PayPal for local testing (refused in production).
    PAYPAL_PROVIDER: z.enum(["none", "mock", "paypal"]).default("none"),
    PAYPAL_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
    PAYPAL_CLIENT_ID: z.string().optional(),
    PAYPAL_CLIENT_SECRET: z.string().optional(),
    PAYPAL_WEBHOOK_ID: z.string().optional(), // the id PayPal shows for the webhook you registered; used to check that calls really come from PayPal

    // Email. "console" only prints to the terminal (local testing) and is refused in production.
    EMAIL_PROVIDER: z.enum(["console", "resend"]).default("console"),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().optional(), // e.g. McDoris Fashion & Fabrics <orders@mcdorisfashion.com> (the domain must be verified with Resend)

    // SMS and WhatsApp (Twilio). "console" only prints (local testing, number partly hidden) and sends nothing real.
    MESSAGING_PROVIDER: z.enum(["console", "twilio"]).default("console"),
    TWILIO_ACCOUNT_SID: z.string().optional(),
    TWILIO_AUTH_TOKEN: z.string().optional(),
    TWILIO_MESSAGING_SERVICE_SID: z.string().optional(), // preferred for SMS; or use TWILIO_SMS_FROM
    TWILIO_SMS_FROM: z.string().optional(), // e.g. +13015550100
    TWILIO_WHATSAPP_FROM: z.string().optional(), // the approved WhatsApp sender, e.g. +13015550100
    // Content SIDs (HX...) of the WhatsApp templates approved by Meta, one per event. Missing = that WhatsApp message is not sent.
    TWILIO_WA_TEMPLATE_ORDER_CONFIRMED: z.string().optional(),
    TWILIO_WA_TEMPLATE_ORDER_SHIPPED: z.string().optional(),
    TWILIO_WA_TEMPLATE_BOOKING_CONFIRMED: z.string().optional(),
    TWILIO_WA_TEMPLATE_BOOKING_REMINDER: z.string().optional(),

    // Live shipping prices for US addresses. "none" = flat-rate table only. "mock" = fake prices for local testing (refused in production).
    SHIPPING_PROVIDER: z.enum(["none", "mock", "usps"]).default("none"),
    USPS_CLIENT_ID: z.string().optional(),
    USPS_CLIENT_SECRET: z.string().optional(),
    USPS_API_BASE: z.string().url().default("https://apis.usps.com"),

    // Spanish draft translations for staff to review. "none" = the Suggest-Spanish button is off. "mock" only tags the text (local testing, refused in production).
    TRANSLATION_PROVIDER: z.enum(["none", "mock", "deepl"]).default("none"),
    DEEPL_API_KEY: z.string().optional(), // a key ending in :fx is a free-plan key (handled automatically)

    // Image uploads (Vercel Blob). Added automatically by Vercel when a Blob store is connected.
    BLOB_READ_WRITE_TOKEN: z.string().optional(),

    // Secret for the scheduled clean-up job (Vercel Cron sends it as a Bearer token).
    CRON_SECRET: z.string().min(16).optional(),
    // Shared secret the website (frontend) sends with each forwarded request so the API can trust the visitor address it passes along.
    PROXY_SECRET: z.string().min(24).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && env.PAYMENT_PROVIDER === "mock") {
      ctx.addIssue({ code: "custom", path: ["PAYMENT_PROVIDER"], message: "mock payments are not allowed in production" });
    }
    if (env.NODE_ENV === "production" && env.PAYPAL_PROVIDER === "mock") {
      ctx.addIssue({ code: "custom", path: ["PAYPAL_PROVIDER"], message: "mock PayPal is not allowed in production" });
    }
    if (env.NODE_ENV === "production" && env.CLOVER_INVENTORY_PROVIDER === "mock") {
      ctx.addIssue({ code: "custom", path: ["CLOVER_INVENTORY_PROVIDER"], message: "mock Clover inventory is not allowed in production" });
    }
    if (env.NODE_ENV === "production" && env.CLOVER_REST_TOKEN) {
      ctx.addIssue({ code: "custom", path: ["CLOVER_REST_TOKEN"], message: "CLOVER_REST_TOKEN is a sandbox test token and is not allowed in production; use Connect Clover" });
    }
    if (env.CLOVER_INVENTORY_PROVIDER === "clover") {
      if (env.CLOVER_REST_TOKEN) {
        if (!env.CLOVER_MERCHANT_ID) ctx.addIssue({ code: "custom", path: ["CLOVER_MERCHANT_ID"], message: "CLOVER_MERCHANT_ID is required with CLOVER_REST_TOKEN" });
      } else {
        for (const key of ["CLOVER_APP_ID", "CLOVER_APP_SECRET"] as const) {
          if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when CLOVER_INVENTORY_PROVIDER=clover (or set CLOVER_REST_TOKEN for sandbox testing)` });
        }
      }
    }
    if (env.PAYPAL_PROVIDER === "paypal") {
      for (const key of ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when PAYPAL_PROVIDER=paypal` });
      }
    }
    if (env.NODE_ENV === "production" && env.EMAIL_PROVIDER === "console") {
      ctx.addIssue({ code: "custom", path: ["EMAIL_PROVIDER"], message: "console email is not allowed in production" });
    }
    if (env.EMAIL_PROVIDER === "resend") {
      for (const key of ["RESEND_API_KEY", "EMAIL_FROM"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when EMAIL_PROVIDER=resend` });
      }
    }
    if (env.NODE_ENV === "production" && env.SHIPPING_PROVIDER === "mock") {
      ctx.addIssue({ code: "custom", path: ["SHIPPING_PROVIDER"], message: "mock shipping is not allowed in production" });
    }
    if (env.SHIPPING_PROVIDER === "usps") {
      for (const key of ["USPS_CLIENT_ID", "USPS_CLIENT_SECRET"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when SHIPPING_PROVIDER=usps` });
      }
    }
    if (env.NODE_ENV === "production" && env.TRANSLATION_PROVIDER === "mock") {
      ctx.addIssue({ code: "custom", path: ["TRANSLATION_PROVIDER"], message: "mock translation is not allowed in production" });
    }
    if (env.TRANSLATION_PROVIDER === "deepl" && !env.DEEPL_API_KEY) {
      ctx.addIssue({ code: "custom", path: ["DEEPL_API_KEY"], message: "DEEPL_API_KEY is required when TRANSLATION_PROVIDER=deepl" });
    }
    if (env.MESSAGING_PROVIDER === "twilio") {
      for (const key of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when MESSAGING_PROVIDER=twilio` });
      }
    }
    if (env.ONLINE_ORDERING === "on" && env.PAYMENT_PROVIDER === "none" && env.PAYPAL_PROVIDER === "none") {
      ctx.addIssue({ code: "custom", path: ["ONLINE_ORDERING"], message: "ONLINE_ORDERING=on needs a payment system (PAYMENT_PROVIDER or PAYPAL_PROVIDER)" });
    }
    if (env.PAYMENT_PROVIDER === "clover") {
      for (const key of ["CLOVER_MERCHANT_ID", "CLOVER_API_TOKEN", "CLOVER_WEBHOOK_SECRET"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when PAYMENT_PROVIDER=clover` });
      }
    }
  });

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

/** Validated lazily so `next build` does not need secrets. Fails fast at first real use. */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${problems}`);
  }
  cached = parsed.data;
  return cached;
}

export function parseEnv(source: Record<string, string | undefined>) {
  return schema.safeParse(source);
}

export function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

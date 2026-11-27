import { describe, expect, it } from "vitest";
import { markdownToEmailHtml, markdownToText } from "../../src/lib/email/markdown-email";
import { campaignMessage, confirmSubscriptionMessage, welcomeMessage } from "../../src/lib/email/newsletter-template";
import { campaignCreate, campaignUpdate, confirmSchema, subscribeSchema } from "../../src/lib/newsletter-schemas";
import { kindSchemas, publicContent, KEYED_KINDS } from "../../src/lib/content";
import { DEFAULT_SETTINGS, newsletterSchema, publicSettings } from "../../src/lib/settings";
import { campaignReady } from "../../src/lib/newsletter";
import type { IContent } from "../../src/models/Content";

const shop = { name: "McDoris", email: "a@b.co", phones: [], whatsapp: "" };

describe("markdown for emails", () => {
  it("never lets HTML through", () => {
    const h = markdownToEmailHtml('Hello <script>alert(1)</script> **bold**\n\n[x](javascript:alert(1)) [ok](https://example.com/a?b=1&c=2)');
    expect(h).not.toContain("<script>");
    expect(h).toContain("&lt;script&gt;");
    expect(h).not.toContain('href="javascript');
    expect(h).toContain('<a href="https://example.com/a?b=1&amp;c=2"');
    expect(h).toContain("<strong>bold</strong>");
  });
  it("makes headings, lists and a plain-text version", () => {
    const h = markdownToEmailHtml("# Sale\n\n- one\n- two");
    expect(h).toContain("<h2");
    expect(h).toContain("<li>one</li>");
    expect(markdownToText("**Hi** [shop](https://x.co)")).toBe("Hi shop (https://x.co)");
  });
});

describe("newsletter emails", () => {
  it("confirmation carries the link and is bilingual", () => {
    expect(confirmSubscriptionMessage(shop, "en", "https://s/c?token=abc").text).toContain("https://s/c?token=abc");
    expect(confirmSubscriptionMessage(shop, "es", "https://s/c?token=abc").subject).toMatch(/confirme/i);
  });
  it("welcome shows the code only when there is one", () => {
    expect(welcomeMessage(shop, "en", "https://u").html).not.toContain("WELCOME-");
    const m = welcomeMessage(shop, "en", "https://u", { code: "WELCOME-ABC234", percentOff: 10, validDays: 30 });
    expect(m.html).toContain("WELCOME-ABC234");
    expect(m.text).toContain("10%");
  });
  it("campaigns always have an unsubscribe link and escape the subject", () => {
    const m = campaignMessage(shop, "es", "<b>Oferta</b>", "Hola", "https://u/unsub");
    expect(m.html).toContain("https://u/unsub");
    expect(m.html).not.toContain("<b>Oferta</b>");
    expect(m.text).toContain("https://u/unsub");
  });
});

describe("newsletter input rules", () => {
  it("sign-up needs a valid email, lower-cases it, and refuses unknown fields", () => {
    expect(subscribeSchema.parse({ email: "  Ana@Example.COM " })).toMatchObject({ email: "ana@example.com", language: "en" });
    expect(subscribeSchema.safeParse({ email: "nope" }).success).toBe(false);
    expect(subscribeSchema.safeParse({ email: "a@b.co", status: "confirmed" }).success).toBe(false);
    expect(subscribeSchema.safeParse({ email: "a@b.co", source: "foot er" }).success).toBe(false);
  });
  it("confirm token has a sane size", () => {
    expect(confirmSchema.safeParse({ token: "short" }).success).toBe(false);
    expect(confirmSchema.safeParse({ token: "x".repeat(43) }).success).toBe(true);
  });
  it("campaign text cannot contain HTML", () => {
    expect(campaignCreate.safeParse({ subject: { en: "Sale" }, body: { en: "Hi" } }).success).toBe(true);
    expect(campaignCreate.safeParse({ subject: { en: "Sale" }, body: { en: "<img src=x onerror=alert(1)>" } }).success).toBe(false);
    expect(campaignUpdate.safeParse({}).success).toBe(false);
  });
  it("a campaign is ready only with an English subject and body", () => {
    expect(campaignReady({ subject: { en: "Hi" }, body: { en: "Text" } })).toBe(true);
    expect(campaignReady({ subject: { es: "Hola" }, body: { en: "Text" } })).toBe(false);
    expect(campaignReady({ subject: { en: "Hi" }, body: { en: "  " } })).toBe(false);
  });
});

describe("newsletter settings", () => {
  it("is off by default and the welcome offer is a placeholder", () => {
    expect(DEFAULT_SETTINGS.newsletter.enabled).toBe(false);
    expect(publicSettings(DEFAULT_SETTINGS).newsletter).toEqual({ enabled: false, welcomeOffer: null });
  });
  it("shows the welcome offer publicly only when switched on", () => {
    const s = { ...DEFAULT_SETTINGS, newsletter: { ...DEFAULT_SETTINGS.newsletter, enabled: true, welcomeCouponEnabled: true, welcomePercent: 15 } };
    expect(publicSettings(s).newsletter.welcomeOffer).toEqual({ percentOff: 15, minSubtotalCents: 0 });
  });
  it("rejects silly values", () => {
    expect(newsletterSchema.safeParse({ ...DEFAULT_SETTINGS.newsletter, welcomePercent: 0 }).success).toBe(false);
    expect(newsletterSchema.safeParse({ ...DEFAULT_SETTINGS.newsletter, welcomePercent: 101 }).success).toBe(false);
    expect(newsletterSchema.safeParse({ ...DEFAULT_SETTINGS.newsletter, extra: 1 }).success).toBe(false);
  });
});

describe("blog posts", () => {
  const ok = { title: { en: "Caring for Ankara" }, excerpt: { en: "Tips" }, body: { en: "# Wash gently" }, coverImage: "https://example.com/a.jpg", tags: ["care", "fabric"] };
  it("validates a post and refuses HTML or http images", () => {
    expect(kindSchemas.post.safeParse(ok).success).toBe(true);
    expect(kindSchemas.post.safeParse({ ...ok, body: { en: "<script>x</script>" } }).success).toBe(false);
    expect(kindSchemas.post.safeParse({ ...ok, coverImage: "http://example.com/a.jpg" }).success).toBe(false);
    expect(kindSchemas.post.safeParse({ ...ok, tags: Array(11).fill("a") }).success).toBe(false);
    expect(kindSchemas.post.safeParse({ title: { es: "Solo español" } }).success).toBe(false);
  });
  it("posts live at an address like pages", () => {
    expect(KEYED_KINDS).toContain("post");
  });
  it("shows the chosen language, falls back to English, and uses the start date as publish date", () => {
    const c = { _id: "1", kind: "post", key: "care", data: ok, active: true, sortOrder: 0, startsAt: new Date("2026-12-10T12:00:00Z"), createdAt: new Date("2026-12-01T00:00:00Z") } as unknown as IContent;
    const p = publicContent(c, "es") as Record<string, unknown>;
    expect(p.title).toBe("Caring for Ankara");
    expect(p.slug).toBe("care");
    expect(p.publishedAt).toBe("2026-12-10T12:00:00.000Z");
    expect(p.tags).toEqual(["care", "fabric"]);
  });
});

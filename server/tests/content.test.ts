import { describe, expect, it } from "vitest";
import { adminContent, contentCreate, contentUpdate, kindSchemas, noHtml, publicContent, visibleFilter } from "../src/lib/content";
import { displayName, reviewCreate, reviewModerate, summarise } from "../src/lib/reviews";
import { contactMessage } from "../src/lib/email/contact-template";
import type { IContent } from "../src/models/Content";

const mk = (kind: IContent["kind"], data: Record<string, unknown>, key?: string): IContent => ({ _id: "507f1f77bcf86cd799439011" as never, kind, key, data, active: true, sortOrder: 0, createdAt: new Date(), updatedAt: new Date() });

describe("content validation", () => {
  it("refuses raw HTML everywhere", () => {
    expect(noHtml("Hello **world** [link](https://x.test)")).toBe(true);
    expect(noHtml("Hi <script>alert(1)</script>")).toBe(false);
    expect(noHtml("<img src=x onerror=1>")).toBe(false);
    expect(kindSchemas.page.safeParse({ title: { en: "About" }, body: { en: "<b>x</b>" } }).success).toBe(false);
    expect(kindSchemas.faq.safeParse({ question: { en: "Q <i>1</i>" }, answer: { en: "A" } }).success).toBe(false);
  });
  it("needs English text and rejects unknown fields", () => {
    expect(kindSchemas.faq.safeParse({ question: { es: "P" }, answer: { en: "A" } }).success).toBe(false);
    expect(kindSchemas.faq.safeParse({ question: { en: "Q" }, answer: { en: "A" }, extra: 1 }).success).toBe(false);
    expect(kindSchemas.faq.safeParse({ question: { en: "Q" }, answer: { en: "A" } }).success).toBe(true);
  });
  it("banner links: site path or https only; images https only", () => {
    const base = { placement: "home_hero", title: { en: "Sale" } };
    expect(kindSchemas.banner.safeParse({ ...base, link: "/shop/fabrics" }).success).toBe(true);
    expect(kindSchemas.banner.safeParse({ ...base, link: "https://example.com" }).success).toBe(true);
    expect(kindSchemas.banner.safeParse({ ...base, link: "javascript:alert(1)" }).success).toBe(false);
    expect(kindSchemas.banner.safeParse({ ...base, link: "//evil.test" }).success).toBe(false);
    expect(kindSchemas.banner.safeParse({ ...base, image: "http://x.test/a.png" }).success).toBe(false);
    expect(kindSchemas.banner.safeParse({ ...base, placement: "footer" }).success).toBe(false);
  });
  it("a hiring advert says how to apply", () => {
    expect(kindSchemas.job.safeParse({ title: { en: "Tailor" } }).success).toBe(false);
    expect(kindSchemas.job.safeParse({ title: { en: "Tailor" }, applyEmail: "Jobs@Shop.com" }).success).toBe(true);
  });
  it("page address and update rules", () => {
    expect(contentCreate.safeParse({ key: "About Us", data: {} }).success).toBe(false);
    expect(contentCreate.parse({ key: "about", data: {} }).active).toBe(true);
    expect(contentUpdate.safeParse({}).success).toBe(false);
    expect(contentUpdate.safeParse({ active: false }).success).toBe(true);
    expect(contentUpdate.safeParse({ key: "other" }).success).toBe(false);
  });
});

describe("content for the public", () => {
  it("shows the chosen language and falls back to English", () => {
    const f = mk("faq", { question: { en: "Do you ship?", es: "¿Envían?" }, answer: { en: "Yes" } });
    expect(publicContent(f, "es")).toMatchObject({ question: "¿Envían?", answer: "Yes" });
    expect(publicContent(f, "en")).toMatchObject({ question: "Do you ship?" });
  });
  it("pages use their key as the address; admin sees both languages", () => {
    const pg = mk("page", { title: { en: "About" }, body: { en: "Hi" } }, "about");
    expect(publicContent(pg, "en")).toMatchObject({ slug: "about", title: "About" });
    expect(adminContent(pg).data).toHaveProperty("title");
  });
  it("only active items inside their dates are listed", () => {
    const f = visibleFilter(new Date("2026-12-10T00:00:00Z"));
    expect(f.active).toBe(true);
    expect(JSON.stringify(f)).toContain("startsAt");
    expect(JSON.stringify(f)).toContain("endsAt");
  });
});

describe("reviews", () => {
  it("validates rating and text", () => {
    expect(reviewCreate.safeParse({ rating: 5, body: "Lovely fabric, true to colour." }).success).toBe(true);
    expect(reviewCreate.safeParse({ rating: 0, body: "Lovely fabric, true to colour." }).success).toBe(false);
    expect(reviewCreate.safeParse({ rating: 4.5, body: "Lovely fabric, true to colour." }).success).toBe(false);
    expect(reviewCreate.safeParse({ rating: 5, body: "short" }).success).toBe(false);
    expect(reviewCreate.safeParse({ rating: 5, body: "Nice <script>x</script> fabric" }).success).toBe(false);
    expect(reviewCreate.safeParse({ rating: 5, body: "Lovely fabric, true to colour.", verifiedPurchase: true }).success).toBe(false); // cannot be set by the customer
    expect(reviewCreate.safeParse({ rating: 5, body: "Lovely fabric, true to colour.", status: "approved" }).success).toBe(false);
  });
  it("shows only first name and last initial", () => {
    expect(displayName("Ana Okafor")).toBe("Ana O.");
    expect(displayName("  chidi  ")).toBe("chidi");
    expect(displayName("Mary Jane van Dyke")).toBe("Mary D.");
    expect(displayName("")).toBe("Customer");
  });
  it("summarises ratings", () => {
    expect(summarise([])).toEqual({ average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
    const s = summarise([{ _id: 5, n: 3 }, { _id: 4, n: 1 }, { _id: 1, n: 1 }]);
    expect(s.count).toBe(5);
    expect(s.average).toBe(4); // (15+4+1)/5
    expect(s.distribution[5]).toBe(3);
  });
  it("moderation accepts only known statuses", () => {
    expect(reviewModerate.safeParse({ status: "approved", shopReply: "Thank you!" }).success).toBe(true);
    expect(reviewModerate.safeParse({ status: "deleted" }).success).toBe(false);
  });
});

describe("contact email", () => {
  it("escapes the visitor's text and keeps the subject on one line", () => {
    const m = contactMessage({ name: "Shop", email: "", phones: [], whatsapp: "" }, { name: "Eve", email: "e@x.com", subject: "Hi\r\nBcc: x@y.com", message: "<script>alert(1)</script>" });
    expect(m.html).not.toContain("<script>");
    expect(m.subject).not.toMatch(/[\r\n]/);
  });
});

describe("showcase content kinds (testimonial, deal, appointment)", () => {
  it("testimonial needs name+quote, rating 0-5", () => {
    expect(kindSchemas.testimonial.safeParse({ name: "Ada", quote: "Lovely work", rating: 5 }).success).toBe(true);
    expect(kindSchemas.testimonial.safeParse({ name: "Ada", quote: "x", rating: 6 }).success).toBe(false);
    expect(kindSchemas.testimonial.safeParse({ quote: "x" }).success).toBe(false);
  });
  it("deal keeps product slugs and public output carries endsAt", () => {
    expect(kindSchemas.deal.safeParse({ title: "Weekend deal", productSlugs: ["a-b"] }).success).toBe(true);
    const item = { ...mk("deal", { title: "Weekend deal", productSlugs: ["a-b"] }), endsAt: new Date("2027-01-01T00:00:00Z") } as IContent;
    const out = publicContent(item, "en") as Record<string, unknown>;
    expect(out.productSlugs).toEqual(["a-b"]);
    expect(out.endsAt).toBeTruthy();
  });
  it("appointment needs a 8-15 digit whatsapp number", () => {
    const ok = { enabled: true, title: "Book", buttonLabel: "Chat", whatsapp: "12409409615" };
    expect(kindSchemas.appointment.safeParse(ok).success).toBe(true);
    expect(kindSchemas.appointment.safeParse({ ...ok, whatsapp: "12" }).success).toBe(false);
  });
});

describe("appointment number rules", () => {
  const base = { title: "Book", buttonLabel: "Chat" };
  it("allows an empty number only when switched off", () => {
    expect(kindSchemas.appointment.safeParse({ ...base, enabled: false, whatsapp: "" }).success).toBe(true);
    expect(kindSchemas.appointment.safeParse({ ...base, enabled: true, whatsapp: "" }).success).toBe(false);
  });
});

describe("order_whatsapp kind", () => {
  it("needs a digits-only number and a message", () => {
    const ok = { whatsapp: "2347075947462", message: "Hello, I'd like to order: {product}\n{link}" };
    expect(kindSchemas.order_whatsapp.safeParse(ok).success).toBe(true);
    expect(kindSchemas.order_whatsapp.safeParse({ ...ok, whatsapp: "+234 70" }).success).toBe(false);
    expect(kindSchemas.order_whatsapp.safeParse({ ...ok, message: "" }).success).toBe(false);
    expect(kindSchemas.order_whatsapp.safeParse({ ...ok, message: "<b>hi</b>" }).success).toBe(false);
  });
});

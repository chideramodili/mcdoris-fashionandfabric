import { afterEach, describe, expect, it, vi } from "vitest";

let env: Record<string, string | undefined> = { TRANSLATION_PROVIDER: "none" };
vi.mock("../src/lib/env", () => ({ getEnv: () => env }));
import { missingSpanish, translateSchema, translateToSpanish, translationEnabled } from "../src/lib/translate";

afterEach(() => vi.unstubAllGlobals());

describe("translate request", () => {
  it("accepts a few texts and refuses empty, duplicate, oversized or extra input", () => {
    expect(translateSchema.safeParse({ items: [{ key: "name", text: "Royal Ankara" }] }).success).toBe(true);
    expect(translateSchema.safeParse({ items: [] }).success).toBe(false);
    expect(translateSchema.safeParse({ items: [{ key: "a", text: "x" }, { key: "a", text: "y" }] }).success).toBe(false);
    expect(translateSchema.safeParse({ items: [{ key: "a", text: "x".repeat(5001) }] }).success).toBe(false);
    expect(translateSchema.safeParse({ items: Array.from({ length: 21 }, (_, i) => ({ key: `k${i}`, text: "x" })) }).success).toBe(false);
    expect(translateSchema.safeParse({ items: Array.from({ length: 5 }, (_, i) => ({ key: `k${i}`, text: "x".repeat(4500) })) }).success).toBe(false);
    expect(translateSchema.safeParse({ items: [{ key: "a", text: "x", html: true }] }).success).toBe(false);
  });
});

describe("providers", () => {
  it("is off by default and says so plainly", async () => {
    env = { TRANSLATION_PROVIDER: "none" };
    expect(translationEnabled()).toBe(false);
    await expect(translateToSpanish(["Hello"])).rejects.toMatchObject({ status: 503, code: "TRANSLATION_OFF" });
  });
  it("mock mode tags the text so it is obviously not real", async () => {
    env = { TRANSLATION_PROVIDER: "mock" };
    expect(await translateToSpanish(["Hello", "Bye"])).toEqual(["[ES] Hello", "[ES] Bye"]);
  });
  it("DeepL: sends English->Spanish with the key in a header, and picks the free host for :fx keys", async () => {
    env = { TRANSLATION_PROVIDER: "deepl", DEEPL_API_KEY: "abc:fx" };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ translations: [{ text: "Hola" }, { text: "Adiós" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await translateToSpanish(["Hello", "Bye"])).toEqual(["Hola", "Adiós"]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api-free.deepl.com/v2/translate");
    expect((init.headers as Record<string, string>).authorization).toBe("DeepL-Auth-Key abc:fx");
    expect(url).not.toContain("abc"); // the key never goes in the address
    expect(JSON.parse(init.body as string)).toMatchObject({ text: ["Hello", "Bye"], source_lang: "EN", target_lang: "ES" });
    env = { TRANSLATION_PROVIDER: "deepl", DEEPL_API_KEY: "paidkey" };
    await translateToSpanish(["Hello", "Bye"]);
    expect((fetchMock.mock.calls[1] as unknown as [string])[0]).toBe("https://api.deepl.com/v2/translate");
  });
  it("DeepL problems become clear errors, never a crash or a leaked key", async () => {
    env = { TRANSLATION_PROVIDER: "deepl", DEEPL_API_KEY: "secret-key" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response("quota", { status: 456 })));
    await expect(translateToSpanish(["x"])).rejects.toMatchObject({ status: 503, code: "TRANSLATION_QUOTA" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 500 })));
    await expect(translateToSpanish(["x"])).rejects.toMatchObject({ status: 502, code: "TRANSLATION_FAILED" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("secret-key network down"); }));
    const err = await translateToSpanish(["x"]).catch((e) => e);
    expect(err.code).toBe("TRANSLATION_FAILED");
    expect(String(err.message)).not.toContain("secret-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ translations: [] }), { status: 200 })));
    await expect(translateToSpanish(["x"])).rejects.toMatchObject({ code: "TRANSLATION_FAILED" });
  });
});

describe("finding what needs Spanish", () => {
  it("lists only fields with English text and no Spanish", () => {
    const r = missingSpanish("data.", { title: { en: "Care tips" }, body: { en: "Text", es: "Texto" }, excerpt: { en: "  ", es: "" }, note: { en: "Hi", es: "  " }, image: "https://x", n: 5 });
    expect(r).toEqual([{ path: "data.title", en: "Care tips" }, { path: "data.note", en: "Hi" }]);
  });
});

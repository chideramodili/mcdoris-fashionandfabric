export type FaqItem = { question: string; answer: string };
export type TextPage = { title: string; body: string };
export type PageContent = {
  about: TextPage;
  returns: TextPage;
  faq: { title: string; items: FaqItem[] };
};

// Sample text. The client replaces it from the admin.
export const DEFAULT_CONTENT: PageContent = {
  about: {
    title: "About Us",
    body: "McDoris Fashion & Fabrics brings you quality clothes and fabrics.\n\nTell your story here: who you are, what you sell, and why customers love you.",
  },
  returns: {
    title: "Returns & Exchanges",
    body: "Write your returns and exchange policy here.\n\nExplain how long customers have, what condition items must be in, and how to contact you.",
  },
  faq: {
    title: "Frequently Asked Questions",
    items: [
      {
        question: "How do I place an order?",
        answer: "Open any product and tap Order on WhatsApp. We will confirm the details with you there.",
      },
      {
        question: "Do you deliver?",
        answer: "Yes. Message us on WhatsApp with your location and we will confirm delivery details.",
      },
    ],
  },
};

import { api, ApiError } from "./backend";

// The backend is used whenever either address is set (pages run on the server, the admin screen in the browser).
const CONNECTED = Boolean(process.env.API_URL || process.env.NEXT_PUBLIC_API_URL);

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

function text(v: unknown, fallback: string, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : fallback;
}

// Takes anything and returns a safe, complete PageContent
export function mergeContent(data: unknown): PageContent {
  const d = obj(data);
  const about = obj(d.about);
  const returns = obj(d.returns);
  const faq = obj(d.faq);

  const items = Array.isArray(faq.items)
    ? faq.items
        .slice(0, 50)
        .map((i) => ({
          question: text(obj(i).question, "", 200),
          answer: text(obj(i).answer, "", 2000),
        }))
        .filter((i) => i.question.trim() && i.answer.trim())
    : DEFAULT_CONTENT.faq.items;

  return {
    about: {
      title: text(about.title, DEFAULT_CONTENT.about.title, 100),
      body: text(about.body, DEFAULT_CONTENT.about.body, 10000),
    },
    returns: {
      title: text(returns.title, DEFAULT_CONTENT.returns.title, 100),
      body: text(returns.body, DEFAULT_CONTENT.returns.body, 10000),
    },
    faq: {
      title: text(faq.title, DEFAULT_CONTENT.faq.title, 100),
      items,
    },
  };
}

// ---- Preview store (only used while there is no backend, in development) ----
type Store = { __mcdorisPages?: PageContent };

export function readPreview(): PageContent {
  return (globalThis as Store).__mcdorisPages ?? DEFAULT_CONTENT;
}

export function writePreview(content: PageContent) {
  (globalThis as Store).__mcdorisPages = content;
}

// ---- Reading and saving ----
type BackendPage = { page: { title: string | null; body: string | null } };
type BackendFaq = { items: { id: string; question: string | null; answer: string | null }[] };

async function readPage(slug: string): Promise<{ title: string; body: string } | null> {
  try {
    const res = await api<BackendPage>(`/pages/${slug}`, { revalidate: 10 });
    return { title: res.page.title ?? "", body: res.page.body ?? "" };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export async function getPageContent(): Promise<PageContent> {
  try {
    if (CONNECTED) {
      const [about, returns, faqPage, faqList] = await Promise.all([
        readPage("about"),
        readPage("returns"),
        readPage("faq"),
        api<BackendFaq>("/content/faq", { revalidate: 10 }),
      ]);
      // Anything not saved yet keeps the sample text.
      const items = faqPage
        ? faqList.items.map((i) => ({ question: i.question ?? "", answer: i.answer ?? "" }))
        : faqList.items.length
          ? faqList.items.map((i) => ({ question: i.question ?? "", answer: i.answer ?? "" }))
          : DEFAULT_CONTENT.faq.items;
      return mergeContent({
        about: about ?? undefined,
        returns: returns ?? undefined,
        faq: { title: faqPage?.title || DEFAULT_CONTENT.faq.title, items },
      });
    }

    // No backend: the server reads the preview store directly
    if (typeof window === "undefined") return readPreview();

    // No backend, in the browser (admin screen)
    const res = await fetch("/api/page-content", { cache: "no-store" });
    if (!res.ok) return DEFAULT_CONTENT;
    return mergeContent(await res.json());
  } catch {
    return DEFAULT_CONTENT;
  }
}

type AdminItem = { id: string; key: string | null; sortOrder: number };

async function savePage(slug: string, title: string, body: string | null) {
  const data = { title: { en: title.trim() }, ...(body !== null && body.trim() ? { body: { en: body.trim() } } : {}) };
  const list = await api<{ items: AdminItem[] }>("/admin/content/page");
  const existing = list.items.find((i) => i.key === slug);
  if (existing) await api(`/admin/content/page/${existing.id}`, { method: "PATCH", body: { data, active: true } });
  else await api("/admin/content/page", { method: "POST", body: { key: slug, data, active: true } });
}

export async function savePageContent(content: PageContent): Promise<void> {
  if (!CONNECTED) {
    const res = await fetch("/api/page-content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(content),
    });
    if (!res.ok) throw new Error("Could not save. Please try again.");
    return;
  }

  try {
    await savePage("about", content.about.title, content.about.body);
    await savePage("returns", content.returns.title, content.returns.body);
    await savePage("faq", content.faq.title, null);

    // Questions: update the ones that exist, add new ones, remove extras, keep the order.
    const existing = (await api<{ items: AdminItem[] }>("/admin/content/faq")).items;
    const wanted = content.faq.items;
    for (let i = 0; i < wanted.length; i++) {
      const data = { question: { en: wanted[i].question.trim() }, answer: { en: wanted[i].answer.trim() } };
      if (existing[i]) await api(`/admin/content/faq/${existing[i].id}`, { method: "PATCH", body: { data, sortOrder: i + 1, active: true } });
      else await api("/admin/content/faq", { method: "POST", body: { data, sortOrder: i + 1, active: true } });
    }
    for (let i = wanted.length; i < existing.length; i++) await api(`/admin/content/faq/${existing[i].id}`, { method: "DELETE" });
  } catch (err) {
    if (err instanceof ApiError) {
      const first = Object.entries(err.fields)[0];
      if (err.status === 422 && first) throw new Error(`${first[1]} (${first[0]})`);
      if (err.status === 401 || err.status === 403) throw new Error("Your admin session has ended. Sign in again.");
      throw new Error(err.message);
    }
    throw new Error("Could not save. Please try again.");
  }
}

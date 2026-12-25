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

const API = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL;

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
export async function getPageContent(): Promise<PageContent> {
  try {
    if (API) {
      const res = await fetch(`${API}/pages`, { cache: "no-store" });
      if (!res.ok) return DEFAULT_CONTENT;
      return mergeContent(await res.json());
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

export async function savePageContent(content: PageContent): Promise<void> {
  const url = API ? `${API}/admin/pages` : "/api/page-content";

  const res = await fetch(url, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content),
  });

  if (!res.ok) {
    let message = "Could not save. Please try again.";
    try {
      const data = await res.json();
      if (data.message) message = data.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
}
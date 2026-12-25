"use client";

import { useEffect, useState } from "react";
import {
  getPageContent,
  savePageContent,
  type PageContent,
} from "../../lib/pageContent";

type Tab = "about" | "faq" | "returns";

const tabs: { key: Tab; label: string }[] = [
  { key: "about", label: "About" },
  { key: "faq", label: "FAQ" },
  { key: "returns", label: "Returns" },
];

const inputClass = "mt-1 w-full rounded-lg border border-line px-4 py-3";

export default function PagesAdmin() {
  const [content, setContent] = useState<PageContent | null>(null);
  const [tab, setTab] = useState<Tab>("about");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getPageContent().then(setContent);
  }, []);

  if (!content) return <p className="text-muted">Loading...</p>;

  function edit(change: (c: PageContent) => PageContent) {
    setSaved(false);
    setContent((c) => (c ? change(c) : c));
  }

  function setFaqItem(index: number, field: "question" | "answer", value: string) {
    edit((c) => ({
      ...c,
      faq: {
        ...c.faq,
        items: c.faq.items.map((it, i) =>
          i === index ? { ...it, [field]: value } : it
        ),
      },
    }));
  }

  function addFaq() {
    edit((c) => ({
      ...c,
      faq: { ...c.faq, items: [...c.faq.items, { question: "", answer: "" }] },
    }));
  }

  function removeFaq(index: number) {
    edit((c) => ({
      ...c,
      faq: { ...c.faq, items: c.faq.items.filter((_, i) => i !== index) },
    }));
  }

  function moveFaq(index: number, direction: -1 | 1) {
    edit((c) => {
      const items = [...c.faq.items];
      const target = index + direction;
      if (target < 0 || target >= items.length) return c;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...c, faq: { ...c.faq, items } };
    });
  }

  async function save() {
    if (!content) return;
    setError("");
    setSaved(false);

    if (!content.about.title.trim() || !content.about.body.trim()) {
      setError("About: the title and text cannot be empty.");
      setTab("about");
      return;
    }
    if (!content.returns.title.trim() || !content.returns.body.trim()) {
      setError("Returns: the title and text cannot be empty.");
      setTab("returns");
      return;
    }
    if (!content.faq.title.trim()) {
      setError("FAQ: the title cannot be empty.");
      setTab("faq");
      return;
    }

    // A question needs an answer and the other way round. Fully blank ones are dropped.
    const items = content.faq.items.filter(
      (i) => i.question.trim() || i.answer.trim()
    );
    if (items.some((i) => !i.question.trim() || !i.answer.trim())) {
      setError("FAQ: every question needs an answer, and every answer needs a question.");
      setTab("faq");
      return;
    }

    const cleaned: PageContent = { ...content, faq: { ...content.faq, items } };

    setBusy(true);
    try {
      await savePageContent(cleaned);
      setContent(cleaned);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <p className="font-heading text-2xl text-black">Page text</p>
      <p className="mt-1 text-sm text-muted">
        Edit what customers read on the About, FAQ and Returns pages.
      </p>

      <div className="mt-6 flex gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg border px-4 py-2 text-sm ${
              tab === t.key
                ? "border-brand bg-brand text-white"
                : "border-line text-black"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(tab === "about" || tab === "returns") && (
        <div className="mt-6">
          <label htmlFor="title" className="block text-sm font-semibold">
            Page title
          </label>
          <input
            id="title"
            value={content[tab].title}
            maxLength={100}
            onChange={(e) =>
              edit((c) => ({ ...c, [tab]: { ...c[tab], title: e.target.value } }))
            }
            className={inputClass}
          />

          <label htmlFor="body" className="mt-5 block text-sm font-semibold">
            Text
          </label>
          <textarea
            id="body"
            rows={14}
            value={content[tab].body}
            maxLength={10000}
            onChange={(e) =>
              edit((c) => ({ ...c, [tab]: { ...c[tab], body: e.target.value } }))
            }
            className={inputClass}
          />
          <p className="mt-1 text-xs text-muted">
            Leave an empty line between paragraphs. Plain text only.
          </p>
        </div>
      )}

      {tab === "faq" && (
        <div className="mt-6">
          <label htmlFor="faqtitle" className="block text-sm font-semibold">
            Page title
          </label>
          <input
            id="faqtitle"
            value={content.faq.title}
            maxLength={100}
            onChange={(e) =>
              edit((c) => ({ ...c, faq: { ...c.faq, title: e.target.value } }))
            }
            className={inputClass}
          />

          <div className="mt-6 space-y-4">
            {content.faq.items.map((item, i) => (
              <div key={i} className="rounded-lg border border-line p-4">
                <label className="block text-sm font-semibold">
                  Question {i + 1}
                  <input
                    value={item.question}
                    maxLength={200}
                    onChange={(e) => setFaqItem(i, "question", e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="mt-3 block text-sm font-semibold">
                  Answer
                  <textarea
                    rows={4}
                    value={item.answer}
                    maxLength={2000}
                    onChange={(e) => setFaqItem(i, "answer", e.target.value)}
                    className={inputClass}
                  />
                </label>

                <div className="mt-3 flex gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => moveFaq(i, -1)}
                    disabled={i === 0}
                    className="rounded border border-line px-3 py-1 disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveFaq(i, 1)}
                    disabled={i === content.faq.items.length - 1}
                    className="rounded border border-line px-3 py-1 disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFaq(i)}
                    className="rounded border border-red-300 px-3 py-1 text-red-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addFaq}
            className="mt-4 rounded-lg border border-brand px-4 py-2 text-sm text-brand"
          >
            + Add a question
          </button>
        </div>
      )}

      {error && <p className="mt-6 text-sm text-red-600">{error}</p>}
      {saved && <p className="mt-6 text-sm text-green-600">Saved.</p>}

      <button
        type="button"
        onClick={save}
        disabled={busy}
        className="mt-6 rounded-lg bg-brand px-6 py-3 font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Saving..." : "Save all changes"}
      </button>
    </div>
  );
}
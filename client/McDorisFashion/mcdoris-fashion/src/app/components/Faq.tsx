"use client";

import { useState } from "react";

const faqs = [
  {
    question: "How long does delivery take?",
    answer: "Replace with the store's real delivery times.",
  },
  {
    question: "Can I return an item?",
    answer: "Replace with the store's real return rules. See the Returns page.",
  },
  {
    question: "How do I pay?",
    answer: "Replace with the payment methods the store accepts.",
  },
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="mt-6">
      {faqs.map((f, i) => (
        <div key={f.question} className="border-b py-4">
          <button
            onClick={() => setOpen(open === i ? null : i)}
            className="flex w-full justify-between gap-4 text-left font-semibold"
          >
            <span>{f.question}</span>
            <span>{open === i ? "−" : "+"}</span>
          </button>
          {open === i && <p className="mt-2 text-gray-600">{f.answer}</p>}
        </div>
      ))}
    </div>
  );
}
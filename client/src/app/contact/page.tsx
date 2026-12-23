"use client";

import { useState } from "react";
import PageTitle from "../components/PageTitle";
import { sendContactMessage } from "../lib/contact"; // ASSUMED name. Match it to your lib/contact.ts

const inputClass =
  "w-full border-b border-line py-3 text-sm outline-none focus:border-black";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatus("sending");
    try {
      await sendContactMessage({ name, email, message });
      setStatus("sent");
      setName("");
      setEmail("");
      setMessage("");
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : "Could not send message.");
    }
  }

  return (
    <main className="pb-16">
      <PageTitle title="Contact Us" />

      <form onSubmit={handleSubmit} className="mx-auto max-w-xl space-y-6 px-6">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className={inputClass}
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          className={inputClass}
        />
        <textarea
          required
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Your message"
          className={`${inputClass} resize-none`}
        />

        {error && <p className="text-sm text-red-500">{error}</p>}
        {status === "sent" && (
          <p className="text-sm text-green-600">
            Thank you! Your message has been sent.
          </p>
        )}

        <button
          type="submit"
          disabled={status === "sending"}
          className="w-full bg-lemon py-3 font-semibold disabled:opacity-60"
        >
          {status === "sending" ? "Sending..." : "Send Message"}
        </button>
      </form>
    </main>
  );
}
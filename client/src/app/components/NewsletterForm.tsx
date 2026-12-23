"use client";

import { useState, FormEvent } from "react";
import { subscribe } from "../lib/newsletter";

export default function NewsletterForm({
  leftImage,
  rightImage,
}: {
  leftImage?: string;
  rightImage?: string;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!email.includes("@")) {
      setError("Enter a valid email.");
      return;
    }

    setError("");
    setSending(true);
    try {
      await subscribe(email);
      setDone(true);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="relative overflow-hidden py-16 md:py-24">
      {leftImage && (
        <img
          src={leftImage}
          alt=""
          className="pointer-events-none absolute bottom-0 left-0 hidden h-[26rem] w-auto md:block"
        />
      )}
      {rightImage && (
        <img
          src={rightImage}
          alt=""
          className="pointer-events-none absolute bottom-0 right-0 hidden h-[26rem] w-auto md:block"
        />
      )}

      <div className="relative mx-auto max-w-2xl px-6 text-center">
        <h2 className="text-3xl md:text-4xl">Subscribe To Our Newsletter</h2>
        <p className="mt-4 text-sm text-muted">
          Be the first to hear about new arrivals and special offers.
        </p>

        {done ? (
          <p className="mt-8 font-medium">Thank you for subscribing!</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="w-full bg-white px-6 py-4 shadow-[0_4px_24px_rgba(0,0,0,0.08)] outline-none placeholder:text-placeholder"
            />

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={sending}
              className="mt-6 rounded-[10px] bg-lemon px-8 py-3 font-semibold text-white shadow-[0_20px_35px_rgba(0,0,0,0.15)] disabled:opacity-60"
            >
              {sending ? "Subscribing..." : "Subscribe Now"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
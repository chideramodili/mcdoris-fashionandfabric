"use client";

import { useState, FormEvent } from "react";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) {
      setMessage("Please enter a valid email.");
      return;
    }
    // Later: send the email to the backend.
    setMessage("Thanks for subscribing!");
    setEmail("");
  }

  return (
    <section className="mx-auto mt-20 max-w-xl px-6 text-center">
      <h2 className="text-3xl font-bold">Subscribe To Our Newsletter</h2>

      <form onSubmit={handleSubmit} className="mt-6">
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          className="w-full border px-4 py-3"
        />
        <button type="submit" className="mt-4 bg-black px-8 py-4 text-white">
          Subscribe Now
        </button>
      </form>

      {message && <p className="mt-4">{message}</p>}
    </section>
  );
}
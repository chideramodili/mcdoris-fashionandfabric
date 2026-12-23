"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "../components/AuthShell";
import { requestPasswordReset } from "../lib/auth";

const inputClass =
  "w-full border-b border-line py-3 text-sm outline-none focus:border-black";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Forgot Password">
      {sent ? (
        <p className="text-sm text-green-600">
          If an account exists for {email}, we sent an email with a link to
          choose a new password. The link works for a short time only.
        </p>
      ) : (
        <form onSubmit={send} className="space-y-6">
          <p className="text-sm text-muted">
            Enter your email and we will send you a link to reset your password.
          </p>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className={inputClass}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-lemon py-3 font-semibold disabled:opacity-60"
          >
            {busy ? "Sending..." : "Send Link"}
          </button>
        </form>
      )}

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/login" className="text-black underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}

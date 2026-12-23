"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "../components/AuthShell";
import {
  requestPasswordReset,
  verifyResetCode,
  resetPassword,
} from "../lib/auth";

const inputClass =
  "w-full border-b border-line py-3 text-sm outline-none focus:border-black";

type Step = "email" | "code" | "reset";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Runs one step safely: shows errors, and stops the button double-clicking.
  async function run(action: () => Promise<void>) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function sendCode(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await requestPasswordReset(email);
      setStep("code");
      setMessage("If an account exists for this email, we sent a code.");
    });
  }

  function resend() {
    run(async () => {
      await requestPasswordReset(email);
      setMessage("If an account exists for this email, we sent a new code.");
    });
  }

  function checkCode(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await verifyResetCode(email, code);
      setStep("reset");
    });
  }

  function saveNewPassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    run(async () => {
      await resetPassword(email, code, password);
      router.push("/login");
    });
  }

  const titles: Record<Step, string> = {
    email: "Forgot Password",
    code: "Enter Code",
    reset: "New Password",
  };

  return (
    <AuthShell title={titles[step]}>
      {step === "email" && (
        <form onSubmit={sendCode} className="space-y-6">
          <p className="text-sm text-muted">
            Enter your email and we will send you a code.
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
            {busy ? "Sending..." : "Send Code"}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={checkCode} className="space-y-6">
          <input
            required
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code"
            className={inputClass}
          />
          <p className="text-sm text-muted">
            Didn&apos;t get it?{" "}
            <button
              type="button"
              onClick={resend}
              className="text-black underline"
            >
              Resend Now
            </button>
          </p>
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-lemon py-3 font-semibold disabled:opacity-60"
          >
            {busy ? "Checking..." : "Continue"}
          </button>
        </form>
      )}

      {step === "reset" && (
        <form onSubmit={saveNewPassword} className="space-y-6">
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            className={inputClass}
          />
          <input
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password"
            className={inputClass}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-lemon py-3 font-semibold disabled:opacity-60"
          >
            {busy ? "Saving..." : "Save Password"}
          </button>
        </form>
      )}

      {message && <p className="mt-4 text-sm text-green-600">{message}</p>}
      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/login" className="text-black underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
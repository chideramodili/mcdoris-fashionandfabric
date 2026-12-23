"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthShell from "../components/AuthShell";
import { resetPasswordWithToken } from "../lib/auth";

const inputClass =
  "w-full border-b border-line py-3 text-sm outline-none focus:border-black";

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 10) return setError("Password must be at least 10 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    try {
      await resetPasswordWithToken(token, password);
      router.push("/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <p className="text-sm text-red-500">
        This link is not complete. Please{" "}
        <Link href="/forgot-password" className="underline">request a new one</Link>.
      </p>
    );
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" className={inputClass} />
      <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm new password" className={inputClass} />
      <button type="submit" disabled={busy} className="w-full bg-lemon py-3 font-semibold disabled:opacity-60">
        {busy ? "Saving..." : "Save Password"}
      </button>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="New Password">
      <Suspense fallback={null}>
        <ResetForm />
      </Suspense>
      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/login" className="text-black underline">Back to sign in</Link>
      </p>
    </AuthShell>
  );
}

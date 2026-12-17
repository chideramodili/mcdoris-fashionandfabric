"use client";

import { useEffect, useState } from "react";
import { PREVIEW } from "../../lib/admin";
import {
  AdminDiscount,
  adminGetDiscounts,
  adminSaveDiscount,
  adminDeleteDiscount,
} from "../../lib/adminDiscounts";
import Field from "../Field";

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black";

// ISO date -> "2026-08-31" for the date box
function toDateInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function statusOf(d: AdminDiscount) {
  if (!d.active) return { text: "Off", style: "bg-gray-200 text-muted" };
  if (d.expiresAt && new Date(d.expiresAt).getTime() < Date.now())
    return { text: "Expired", style: "bg-red-100 text-red-600" };
  return { text: "Active", style: "bg-green-100 text-green-700" };
}

function DiscountForm({
  discount,
  existingCodes,
  onSaved,
  onCancel,
}: {
  discount?: AdminDiscount;
  existingCodes: string[];
  onSaved: (saved: AdminDiscount) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState(discount?.code ?? "");
  const [percent, setPercent] = useState(
    discount ? String(discount.percent) : ""
  );
  const [expires, setExpires] = useState(toDateInput(discount?.expiresAt));
  const [active, setActive] = useState(discount?.active ?? true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const cleanCode = code.trim().toUpperCase();
    const percentNumber = Number(percent);

    if (!/^[A-Z0-9]{3,20}$/.test(cleanCode))
      return setError("The code must be 3 to 20 letters or numbers, no spaces.");
    if (!Number.isInteger(percentNumber) || percentNumber < 1 || percentNumber > 100)
      return setError("Percent off must be a whole number from 1 to 100.");

    const taken = existingCodes.some(
      (c) => c === cleanCode && c !== discount?.code
    );
    if (taken) return setError("That code already exists.");

    setBusy(true);
    try {
      const saved = await adminSaveDiscount(
        {
          code: cleanCode,
          percent: percentNumber,
          // the code works until the END of the chosen day
          expiresAt: expires
            ? new Date(`${expires}T23:59:59`).toISOString()
            : undefined,
          active,
        },
        discount?.id
      );
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 max-w-xl space-y-5 border border-line bg-white p-6"
    >
      <h2 className="text-xl">{discount ? "Edit code" : "Add code"}</h2>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Code" hint="Customers type this at checkout.">
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. WELCOME10"
            className={inputClass}
          />
        </Field>
        <Field label="Percent off">
          <input
            required
            inputMode="numeric"
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            placeholder="e.g. 10"
            className={inputClass}
          />
        </Field>
      </div>

      <Field
        label="Expires on"
        hint="Optional. Leave empty for a code that never expires."
      >
        <input
          type="date"
          value={expires}
          onChange={(e) => setExpires(e.target.value)}
          className={inputClass}
        />
      </Field>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
        />
        Code is switched on
      </label>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={busy}
          className="bg-lemon px-8 py-3 font-semibold disabled:opacity-60"
        >
          {busy ? "Saving..." : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="px-4 text-sm underline">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function AdminDiscountsPage() {
  const [discounts, setDiscounts] = useState<AdminDiscount[] | null>(null);
  const [editing, setEditing] = useState<AdminDiscount | "new" | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminGetDiscounts()
      .then(setDiscounts)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load.")
      );
  }, []);

  function handleSaved(saved: AdminDiscount) {
    setDiscounts((current) => {
      const list = current ?? [];
      return list.some((d) => d.id === saved.id)
        ? list.map((d) => (d.id === saved.id ? saved : d))
        : [...list, saved];
    });
    setEditing(null);
  }

  async function handleDelete(id: string) {
    setError("");
    try {
      await adminDeleteDiscount(id);
      setDiscounts((current) => current?.filter((d) => d.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setConfirmId(null);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Discount codes</h1>
        {editing === null && (
          <button
            onClick={() => setEditing("new")}
            className="bg-lemon px-6 py-2 text-sm font-semibold"
          >
            + Add code
          </button>
        )}
      </div>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: changes are not saved and will disappear when you
          refresh.
        </p>
      )}

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      {editing !== null && (
        <DiscountForm
          key={editing === "new" ? "new" : editing.id}
          discount={editing === "new" ? undefined : editing}
          existingCodes={discounts?.map((d) => d.code) ?? []}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}

      {!discounts && !error && (
        <p className="mt-6 text-sm text-muted">Loading...</p>
      )}
      {discounts && discounts.length === 0 && (
        <p className="mt-6 text-sm text-muted">No discount codes yet.</p>
      )}

      <ul className="mt-8 max-w-3xl divide-y divide-line border border-line bg-white">
        {discounts?.map((d) => {
          const status = statusOf(d);
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-mono font-semibold">{d.code}</p>
                <p className="text-xs text-muted">
                  {d.percent}% off ·{" "}
                  {d.expiresAt
                    ? `expires ${new Date(d.expiresAt).toLocaleDateString()}`
                    : "never expires"}
                </p>
              </div>

              <span className={`px-3 py-1 text-xs ${status.style}`}>
                {status.text}
              </span>

              <div className="flex gap-3 text-sm">
                <button onClick={() => setEditing(d)} className="underline">
                  Edit
                </button>
                {confirmId === d.id ? (
                  <span>
                    Sure?{" "}
                    <button
                      onClick={() => handleDelete(d.id)}
                      className="text-red-500 underline"
                    >
                      Yes
                    </button>{" "}
                    <button onClick={() => setConfirmId(null)} className="underline">
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => setConfirmId(d.id)}
                    className="text-red-500 underline"
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
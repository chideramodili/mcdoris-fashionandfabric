"use client";

import { useEffect, useState } from "react";
import { PREVIEW, uploadImage } from "../../lib/admin";
import {
  AdminTestimonial,
  adminGetTestimonials,
  adminSaveTestimonial,
  adminDeleteTestimonial,
} from "../../lib/adminSite";
import Field from "../Field";

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black";

function TestimonialForm({
  item,
  onSaved,
  onCancel,
}: {
  item?: AdminTestimonial;
  onSaved: (saved: AdminTestimonial) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [role, setRole] = useState(item?.role ?? "");
  const [quote, setQuote] = useState(item?.quote ?? "");
  const [rating, setRating] = useState(item ? String(item.rating) : "5");
  const [photo, setPhoto] = useState(item?.photo ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      setPhoto(await uploadImage(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const saved = await adminSaveTestimonial(
        {
          name: name.trim(),
          role: role.trim(),
          quote: quote.trim(),
          rating: Number(rating),
          photo: photo || undefined,
        },
        item?.id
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
      className="mt-6 max-w-2xl space-y-5 border border-line bg-white p-6"
    >
      <h2 className="text-xl">{item ? "Edit review" : "Add review"}</h2>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Customer name">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Chioma A."
            className={inputClass}
          />
        </Field>
        <Field label="Role or city" hint="Shown under the name.">
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="e.g. Customer, Owerri"
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="Review" hint={`${quote.length} / 300 characters`}>
        <textarea
          required
          rows={4}
          maxLength={300}
          value={quote}
          onChange={(e) => setQuote(e.target.value)}
          placeholder="What the customer said."
          className={`${inputClass} resize-none`}
        />
      </Field>

      <Field label="Stars">
        <select
          value={rating}
          onChange={(e) => setRating(e.target.value)}
          className={inputClass}
        >
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} star{n > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </Field>

      <div>
        <p className="text-sm font-semibold">Photo (optional)</p>
        {photo && (
          <div className="mt-2">
            <img
              src={photo}
              alt=""
              className="h-20 w-20 rounded-full border border-line object-cover"
            />
            <button
              type="button"
              onClick={() => setPhoto("")}
              className="mt-1 text-xs text-red-500 underline"
            >
              Remove photo
            </button>
          </div>
        )}
        <input
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="mt-3 block text-sm"
        />
        {uploading && <p className="mt-2 text-sm text-muted">Uploading...</p>}
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={busy || uploading}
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

export default function AdminTestimonialsPage() {
  const [items, setItems] = useState<AdminTestimonial[] | null>(null);
  const [editing, setEditing] = useState<AdminTestimonial | "new" | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminGetTestimonials()
      .then(setItems)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load.")
      );
  }, []);

  function handleSaved(saved: AdminTestimonial) {
    setItems((current) => {
      const list = current ?? [];
      return list.some((t) => t.id === saved.id)
        ? list.map((t) => (t.id === saved.id ? saved : t))
        : [...list, saved];
    });
    setEditing(null);
  }

  async function handleDelete(id: string) {
    setError("");
    try {
      await adminDeleteTestimonial(id);
      setItems((current) => current?.filter((t) => t.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setConfirmId(null);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Testimonials</h1>
        {editing === null && (
          <button
            onClick={() => setEditing("new")}
            className="bg-lemon px-6 py-2 text-sm font-semibold"
          >
            + Add review
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-muted">
        Only add real reviews from real customers.
      </p>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: changes are not saved and will disappear when you
          refresh.
        </p>
      )}

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      {editing !== null && (
        <TestimonialForm
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? undefined : editing}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}

      {!items && !error && <p className="mt-6 text-sm text-muted">Loading...</p>}
      {items && items.length === 0 && (
        <p className="mt-6 text-sm text-muted">No reviews yet.</p>
      )}

      <ul className="mt-8 max-w-3xl divide-y divide-line border border-line bg-white">
        {items?.map((t) => (
          <li key={t.id} className="flex items-start gap-4 p-4">
            {t.photo ? (
              <img
                src={t.photo}
                alt=""
                className="h-12 w-12 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="h-12 w-12 shrink-0 rounded-full bg-gray-200" />
            )}

            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {t.name}{" "}
                <span className="text-xs font-normal text-muted">{t.role}</span>
              </p>
              <p className="text-xs text-brand">{"★".repeat(t.rating)}</p>
              <p className="mt-1 text-sm">{t.quote}</p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1 text-sm">
              <button onClick={() => setEditing(t)} className="underline">
                Edit
              </button>
              {confirmId === t.id ? (
                <span>
                  Sure?{" "}
                  <button
                    onClick={() => handleDelete(t.id)}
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
                  onClick={() => setConfirmId(t.id)}
                  className="text-red-500 underline"
                >
                  Delete
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
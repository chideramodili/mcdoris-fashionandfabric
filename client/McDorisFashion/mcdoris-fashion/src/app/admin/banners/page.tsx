"use client";

import { useEffect, useState } from "react";
import { PREVIEW, uploadImage } from "../../lib/admin";
import {
  AdminBanner,
  adminGetBanners,
  adminSaveBanner,
  adminDeleteBanner,
  adminReorderBanners,
} from "../../lib/adminContent";
import Field from "../Field";

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black";

function BannerForm({
  banner,
  onSaved,
  onCancel,
}: {
  banner?: AdminBanner;
  onSaved: (saved: AdminBanner) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(banner?.title ?? "");
  const [text, setText] = useState(banner?.text ?? "");
  const [buttonLabel, setButtonLabel] = useState(banner?.buttonLabel ?? "");
  const [link, setLink] = useState(banner?.link ?? "");
  const [image, setImage] = useState(banner?.image ?? "");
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
      setImage(await uploadImage(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!image) return setError("Please add a picture.");
    if (link && !link.startsWith("/") && !link.startsWith("http"))
      return setError('The link must start with "/" or "http".');

    setBusy(true);
    try {
      const saved = await adminSaveBanner(
        {
          title: title.trim(),
          text: text.trim(),
          buttonLabel: buttonLabel.trim(),
          link: link.trim(),
          image,
        },
        banner?.id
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
      <h2 className="text-xl">{banner ? "Edit banner" : "Add banner"}</h2>

      <Field label="Title" hint="Read by screen readers and Google. Not shown on the picture.">
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. New season"
          className={inputClass}
        />
      </Field>

      <Field label="Text" hint="A short description of the banner.">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Fresh styles are here."
          className={inputClass}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Button text">
          <input
            value={buttonLabel}
            onChange={(e) => setButtonLabel(e.target.value)}
            placeholder="e.g. Shop now"
            className={inputClass}
          />
        </Field>
        <Field label="Button link" hint='Inside the site, start with "/".'>
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="e.g. /shop"
            className={inputClass}
          />
        </Field>
      </div>

      <div>
        <p className="text-sm font-semibold">Picture</p>
        {image && (
          <img
            src={image}
            alt=""
            className="mt-2 h-40 border border-line object-cover"
          />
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

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<AdminBanner[] | null>(null);
  const [editing, setEditing] = useState<AdminBanner | "new" | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminGetBanners()
      .then(setBanners)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load.")
      );
  }, []);

  function handleSaved(saved: AdminBanner) {
    setBanners((current) => {
      const list = current ?? [];
      return list.some((b) => b.id === saved.id)
        ? list.map((b) => (b.id === saved.id ? saved : b))
        : [...list, saved];
    });
    setEditing(null);
  }

  async function handleDelete(id: string) {
    setError("");
    try {
      await adminDeleteBanner(id);
      setBanners((current) => current?.filter((b) => b.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setConfirmId(null);
    }
  }

  async function move(index: number, direction: -1 | 1) {
    if (!banners) return;
    const target = index + direction;
    if (target < 0 || target >= banners.length) return;

    const before = banners;
    const after = [...banners];
    [after[index], after[target]] = [after[target], after[index]];

    setBanners(after); // change the screen first
    try {
      await adminReorderBanners(after.map((b) => b.id));
    } catch (err) {
      setBanners(before); // put it back if saving failed
      setError(err instanceof Error ? err.message : "Could not reorder.");
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl">Banners</h1>
        {editing === null && (
          <button
            onClick={() => setEditing("new")}
            className="bg-lemon px-6 py-2 text-sm font-semibold"
          >
            + Add banner
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-muted">
        The big slides at the top of the homepage, in the order shown here.
      </p>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: changes are not saved and will disappear when you
          refresh.
        </p>
      )}

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      {editing !== null && (
        <BannerForm
          key={editing === "new" ? "new" : editing.id}
          banner={editing === "new" ? undefined : editing}
          onSaved={handleSaved}
          onCancel={() => setEditing(null)}
        />
      )}

      {!banners && !error && (
        <p className="mt-6 text-sm text-muted">Loading...</p>
      )}
      {banners && banners.length === 0 && (
        <p className="mt-6 text-sm text-muted">No banners yet.</p>
      )}

      <ul className="mt-8 divide-y divide-line border border-line bg-white">
        {banners?.map((b, index) => (
          <li key={b.id} className="flex items-center gap-4 p-4">
            {b.image ? (
              <img src={b.image} alt="" className="h-16 w-28 shrink-0 object-cover" />
            ) : (
              <div className="h-16 w-28 shrink-0 bg-gray-200" />
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{b.title}</p>
              <p className="truncate text-xs text-muted">
                {b.buttonLabel} → {b.link}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3 text-sm">
              <button
                onClick={() => move(index, -1)}
                disabled={index === 0}
                aria-label="Move up"
                className="disabled:text-gray-300"
              >
                ↑
              </button>
              <button
                onClick={() => move(index, 1)}
                disabled={index === banners.length - 1}
                aria-label="Move down"
                className="disabled:text-gray-300"
              >
                ↓
              </button>
              <button onClick={() => setEditing(b)} className="underline">
                Edit
              </button>
              {confirmId === b.id ? (
                <span>
                  Sure?{" "}
                  <button
                    onClick={() => handleDelete(b.id)}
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
                  onClick={() => setConfirmId(b.id)}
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
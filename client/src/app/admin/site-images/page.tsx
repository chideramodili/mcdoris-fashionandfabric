"use client";

import { useEffect, useState } from "react";
import { PREVIEW, uploadImage } from "../../lib/admin";
import {
  SiteImages,
  adminGetSiteImages,
  adminSaveSiteImages,
} from "../../lib/adminSite";

const slots: { key: keyof SiteImages; label: string; hint: string }[] = [
  {
    key: "newsletterLeft",
    label: "Newsletter picture (left)",
    hint: "The left picture beside the newsletter sign-up box.",
  },
  {
    key: "newsletterRight",
    label: "Newsletter picture (right)",
    hint: "The right picture beside the newsletter sign-up box.",
  },
  {
    key: "login",
    label: "Login page picture",
    hint: "Shown on the right side of the Sign In page.",
  },
  {
    key: "signup",
    label: "Sign up page picture",
    hint: "Shown on the right side of the Create Account page.",
  },
];

export default function AdminSiteImagesPage() {
  const [images, setImages] = useState<SiteImages>({});
  const [loaded, setLoaded] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminGetSiteImages()
      .then(setImages)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load.")
      )
      .finally(() => setLoaded(true));
  }, []);

  async function handleFile(
    key: keyof SiteImages,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    setSaved("");
    setUploadingKey(key);
    try {
      const url = await uploadImage(file);
      setImages((current) => ({ ...current, [key]: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingKey(null);
    }
  }

  function remove(key: keyof SiteImages) {
    setSaved("");
    setImages((current) => ({ ...current, [key]: undefined }));
  }

  async function handleSave() {
    setError("");
    setSaved("");
    setBusy(true);
    try {
      await adminSaveSiteImages(images);
      setSaved("Pictures saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) return <p className="text-sm text-muted">Loading...</p>;

  return (
    <div>
      <h1 className="text-3xl">Site images</h1>
      <p className="mt-2 text-sm text-muted">
        Pictures used around the website. Change one and press Save.
      </p>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: pictures are shown here only and are not saved.
        </p>
      )}

      <div className="mt-8 grid max-w-3xl gap-6 sm:grid-cols-2">
        {slots.map((slot) => (
          <div key={slot.key} className="border border-line bg-white p-4">
            <p className="text-sm font-semibold">{slot.label}</p>
            <p className="text-xs text-muted">{slot.hint}</p>

            {images[slot.key] ? (
              <img
                src={images[slot.key]}
                alt=""
                className="mt-3 h-44 w-full border border-line object-cover"
              />
            ) : (
              <div className="mt-3 flex h-44 w-full items-center justify-center bg-gray-100 text-xs text-muted">
                No picture
              </div>
            )}

            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFile(slot.key, e)}
              className="mt-3 block w-full text-xs"
            />
            {uploadingKey === slot.key && (
              <p className="mt-1 text-xs text-muted">Uploading...</p>
            )}
            {images[slot.key] && (
              <button
                onClick={() => remove(slot.key)}
                className="mt-2 text-xs text-red-500 underline"
              >
                Remove picture
              </button>
            )}
          </div>
        ))}
      </div>

      {error && <p className="mt-6 text-sm text-red-500">{error}</p>}
      {saved && <p className="mt-6 text-sm text-green-600">{saved}</p>}

      <button
        onClick={handleSave}
        disabled={busy || uploadingKey !== null}
        className="mt-6 bg-lemon px-10 py-3 font-semibold disabled:opacity-60"
      >
        {busy ? "Saving..." : "Save pictures"}
      </button>
    </div>
  );
}
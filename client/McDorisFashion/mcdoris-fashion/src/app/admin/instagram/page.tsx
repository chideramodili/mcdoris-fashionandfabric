"use client";

import { useEffect, useState } from "react";
import { PREVIEW, uploadImage } from "../../lib/admin";
import {
  AdminPost,
  adminGetPosts,
  adminAddPost,
  adminDeletePost,
} from "../../lib/adminContent";

export default function AdminInstagramPage() {
  const [posts, setPosts] = useState<AdminPost[] | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    adminGetPosts()
      .then(setPosts)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load.")
      );
  }, []);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setError("");
    setUploading(true);
    try {
      for (const file of files) {
        const url = await uploadImage(file);
        const post = await adminAddPost(url);
        setPosts((current) => [...(current ?? []), post]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    setError("");
    try {
      await adminDeletePost(id);
      setPosts((current) => current?.filter((p) => p.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
    } finally {
      setConfirmId(null);
    }
  }

  return (
    <div>
      <h1 className="text-3xl">Instagram pictures</h1>
      <p className="mt-2 text-sm text-muted">
        The pictures that move across the Instagram strip on the homepage.
      </p>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: pictures are shown here only and are not saved.
        </p>
      )}

      <div className="mt-6">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Add pictures</span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFiles}
            className="text-sm"
          />
        </label>
        {uploading && <p className="mt-2 text-sm text-muted">Uploading...</p>}
      </div>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}
      {!posts && !error && <p className="mt-6 text-sm text-muted">Loading...</p>}
      {posts && posts.length === 0 && (
        <p className="mt-6 text-sm text-muted">No pictures yet.</p>
      )}

      <div className="mt-8 grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
        {posts?.map((p) => (
          <div key={p.id}>
            {p.image ? (
              <img
                src={p.image}
                alt=""
                className="aspect-square w-full border border-line object-cover"
              />
            ) : (
              <div className="aspect-square w-full bg-gray-200" />
            )}
            <div className="mt-1 text-xs">
              {confirmId === p.id ? (
                <span>
                  Sure?{" "}
                  <button
                    onClick={() => handleDelete(p.id)}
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
                  onClick={() => setConfirmId(p.id)}
                  className="text-red-500 underline"
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
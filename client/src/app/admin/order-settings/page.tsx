"use client";

import { useEffect, useState } from "react";
import {
  fillMessage,
  getOrderSettings,
  saveOrderSettings,
} from "../../lib/orderSettings";

export default function OrderSettingsPage() {
  const [whatsapp, setWhatsapp] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getOrderSettings().then((s) => {
      setWhatsapp(s.whatsapp);
      setMessage(s.message);
      setLoading(false);
    });
  }, []);

  async function save() {
    setError("");
    setSaved(false);

    const digits = whatsapp.trim();
    if (!/^[1-9][0-9]{7,14}$/.test(digits)) {
      setError(
        "Enter the number with the country code, digits only, with no + and no 0 at the start. Example: 2348012345678"
      );
      return;
    }
    if (message.trim().length < 5) {
      setError("The message is too short.");
      return;
    }
    if (message.length > 500) {
      setError("The message is too long (500 characters at most).");
      return;
    }

    setBusy(true);
    try {
      await saveOrderSettings({ whatsapp: digits, message: message.trim() });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-muted">Loading...</p>;

  return (
    <div className="max-w-xl">
      <p className="font-heading text-2xl text-black">Order on WhatsApp</p>
      <p className="mt-1 text-sm text-muted">
        The number and message used by the Order on WhatsApp button on every
        product page.
      </p>

      <div className="mt-6">
        <label htmlFor="wa" className="block text-sm font-semibold">
          WhatsApp number
        </label>
        <input
          id="wa"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          placeholder="2348012345678"
          className="mt-1 w-full rounded-lg border border-line px-4 py-3"
        />
        <p className="mt-1 text-xs text-muted">
          Country code first, digits only. No +, no spaces, no 0 at the start.
        </p>
      </div>

      <div className="mt-6">
        <label htmlFor="msg" className="block text-sm font-semibold">
          Message
        </label>
        <textarea
          id="msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          className="mt-1 w-full rounded-lg border border-line px-4 py-3"
        />
        <p className="mt-1 text-xs text-muted">
          Type {"{product}"} where the product name should go and {"{link}"} where
          the product page link should go.
        </p>
      </div>

      <div className="mt-4 rounded-lg bg-gray-50 p-4 text-sm">
        <p className="font-semibold">What the customer will send:</p>
        <p className="mt-2 whitespace-pre-line">
          {fillMessage(message, "Denim Jacket", "https://yourshop.com/products/12")}
        </p>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {saved && <p className="mt-4 text-sm text-green-600">Saved.</p>}

      <button
        type="button"
        onClick={save}
        disabled={busy}
        className="mt-6 rounded-lg bg-brand px-6 py-3 font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Saving..." : "Save"}
      </button>
    </div>
  );
}
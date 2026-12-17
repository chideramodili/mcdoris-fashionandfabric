"use client";

import { useEffect, useState } from "react";
import { PREVIEW } from "../../lib/admin";
import {
  adminGetAppointment,
  adminSaveAppointment,
} from "../../lib/adminAppointment";
import Field from "../Field";

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black";

export default function AdminAppointmentPage() {
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [title, setTitle] = useState("Book an Appointment");
  const [text, setText] = useState(
    "Want a fitting or a custom outfit? Chat with us on WhatsApp."
  );
  const [buttonLabel, setButtonLabel] = useState("Chat on WhatsApp");
  const [whatsapp, setWhatsapp] = useState("");
  const [message, setMessage] = useState(
    "Hello, I would like to book an appointment."
  );

  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminGetAppointment()
      .then((data) => {
        if (data) {
          setEnabled(data.enabled);
          setTitle(data.title);
          setText(data.text);
          setButtonLabel(data.buttonLabel);
          setWhatsapp(data.whatsapp);
          setMessage(data.message);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved("");

    // keep digits only: "+234 801-234 5678" becomes "2348012345678"
    const digits = whatsapp.replace(/\D/g, "");

    if (enabled) {
      if (digits.startsWith("0"))
        return setError(
          "Start with the country code (for example 234), not with 0."
        );
      if (digits.length < 8 || digits.length > 15)
        return setError("Enter a full WhatsApp number with its country code.");
    }

    setBusy(true);
    try {
      await adminSaveAppointment({
        enabled,
        title: title.trim(),
        text: text.trim(),
        buttonLabel: buttonLabel.trim(),
        whatsapp: digits,
        message: message.trim(),
      });
      setWhatsapp(digits);
      setSaved("Saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) return <p className="text-sm text-muted">Loading...</p>;

  return (
    <div>
      <h1 className="text-3xl">Appointments</h1>
      <p className="mt-2 text-sm text-muted">
        The &quot;Book an appointment&quot; section on the homepage. The button
        opens WhatsApp.
      </p>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: nothing is saved.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-8 max-w-2xl space-y-5">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Show this section on the homepage
        </label>

        <Field label="Title">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field label="Text" hint="A short sentence under the title.">
          <textarea
            required
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={`${inputClass} resize-none`}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Button text">
            <input
              required
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              className={inputClass}
            />
          </Field>

          <Field
            label="WhatsApp number"
            hint="With the country code, no + sign. Example: 2348012345678"
          >
            <input
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="e.g. 2348012345678"
              className={inputClass}
            />
          </Field>
        </div>

        <Field
          label="First message"
          hint="Already typed in the customer's WhatsApp when they tap the button."
        >
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={inputClass}
          />
        </Field>

        {error && <p className="text-sm text-red-500">{error}</p>}
        {saved && <p className="text-sm text-green-600">{saved}</p>}

        <button
          type="submit"
          disabled={busy}
          className="bg-lemon px-10 py-3 font-semibold disabled:opacity-60"
        >
          {busy ? "Saving..." : "Save"}
        </button>
      </form>
    </div>
  );
}
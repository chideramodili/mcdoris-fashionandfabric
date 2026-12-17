"use client";

import { useEffect, useState } from "react";
import { PREVIEW, adminGetProducts } from "../../lib/admin";
import {
  adminGetDeal,
  adminSaveDeal,
  adminEndDeal,
} from "../../lib/adminContent";
import { Product } from "../../types/product";
import { CURRENCY } from "../../lib/settings";
import Field from "../Field";

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black";

function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function AdminDealPage() {
  const [loaded, setLoaded] = useState(false);
  const [running, setRunning] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);

  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [label, setLabel] = useState("");
  const [discount, setDiscount] = useState("");
  const [buttonLabel, setButtonLabel] = useState("");
  const [buttonLink, setButtonLink] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  useEffect(() => {
    Promise.all([adminGetDeal(), adminGetProducts()])
      .then(([deal, list]) => {
        setProducts(list);
        if (deal) {
          setRunning(true);
          setTitle(deal.title);
          setText(deal.text);
          setLabel(deal.label);
          setDiscount(deal.discount);
          setButtonLabel(deal.buttonLabel);
          setButtonLink(deal.buttonLink);
          setEndsAt(toLocalInput(deal.endsAt));
          setPicked(deal.productIds);
        }
        setLoaded(true);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load.");
        setLoaded(true);
      });
  }, []);

  function togglePick(id: string) {
    setPicked((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaved("");

    if (!endsAt || new Date(endsAt).getTime() <= Date.now())
      return setError("The end date must be in the future.");
    if (picked.length === 0)
      return setError("Choose at least one product for the deal.");
    if (
      buttonLink &&
      !buttonLink.startsWith("/") &&
      !buttonLink.startsWith("http")
    )
      return setError('The button link must start with "/" or "http".');

    setBusy(true);
    try {
      await adminSaveDeal({
        title: title.trim(),
        text: text.trim(),
        label: label.trim(),
        discount: discount.trim(),
        buttonLabel: buttonLabel.trim(),
        buttonLink: buttonLink.trim(),
        endsAt: new Date(endsAt).toISOString(),
        productIds: picked,
      });
      setRunning(true);
      setSaved("Deal saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTurnOff() {
    setError("");
    setSaved("");
    try {
      await adminEndDeal();
      setRunning(false);
      setSaved("Deal turned off. The homepage no longer shows it.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not turn off.");
    } finally {
      setConfirmOff(false);
    }
  }

  const term = search.trim().toLowerCase();
  const visible = products.filter((p) => p.name.toLowerCase().includes(term));

  if (!loaded) return <p className="text-sm text-muted">Loading...</p>;

  return (
    <div>
      <h1 className="text-3xl">Deal of the month</h1>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: nothing is saved.
        </p>
      )}

      <p
        className={`mt-4 inline-block px-3 py-1 text-sm ${
          running ? "bg-green-100 text-green-700" : "bg-gray-200 text-muted"
        }`}
      >
        {running
          ? "A deal is running"
          : "No deal is running. The homepage hides the Deals section."}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 max-w-2xl space-y-5">
        <Field label="Title" hint="The big heading of the deal.">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Deals of the Month"
            className={inputClass}
          />
        </Field>

        <Field label="Text" hint="A short sentence under the title.">
          <textarea
            required
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Grab these styles before the timer runs out."
            className={`${inputClass} resize-none`}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Label" hint="Small tag shown on the deal.">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Spring Sale"
              className={inputClass}
            />
          </Field>
          <Field label="Discount" hint="Shown as text.">
            <input
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="e.g. 30% OFF"
              className={inputClass}
            />
          </Field>
          <Field label="Button text">
            <input
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              placeholder="e.g. Buy Now"
              className={inputClass}
            />
          </Field>
          <Field label="Button link" hint='Inside the site, start with "/".'>
            <input
              value={buttonLink}
              onChange={(e) => setButtonLink(e.target.value)}
              placeholder="e.g. /shop"
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Deal ends" hint="The countdown on the homepage counts down to this.">
          <input
            required
            type="datetime-local"
            value={endsAt}
            onChange={(e) => setEndsAt(e.target.value)}
            className={inputClass}
          />
        </Field>

        {/* Product picker */}
        <div>
          <p className="text-sm font-semibold">Products in the deal</p>
          <p className="text-xs text-muted">{picked.length} chosen</p>

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            className={`${inputClass} mt-2`}
          />

          <ul className="mt-2 max-h-72 divide-y divide-line overflow-y-auto border border-line bg-white">
            {visible.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-3 p-3">
                  <input
                    type="checkbox"
                    checked={picked.includes(p.id)}
                    onChange={() => togglePick(p.id)}
                  />
                  {p.image ? (
                    <img src={p.image} alt="" className="h-12 w-10 object-cover" />
                  ) : (
                    <div className="h-12 w-10 bg-gray-200" />
                  )}
                  <span className="flex-1 text-sm">{p.name}</span>
                  <span className="text-sm text-muted">
                    {CURRENCY}
                    {p.price.toLocaleString()}
                  </span>
                </label>
              </li>
            ))}
            {visible.length === 0 && (
              <li className="p-3 text-sm text-muted">No products match.</li>
            )}
          </ul>
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}
        {saved && <p className="text-sm text-green-600">{saved}</p>}

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={busy}
            className="bg-lemon px-8 py-3 font-semibold disabled:opacity-60"
          >
            {busy ? "Saving..." : running ? "Save changes" : "Start deal"}
          </button>

          {running &&
            (confirmOff ? (
              <span className="text-sm">
                Turn off the deal?{" "}
                <button
                  type="button"
                  onClick={handleTurnOff}
                  className="text-red-500 underline"
                >
                  Yes
                </button>{" "}
                <button
                  type="button"
                  onClick={() => setConfirmOff(false)}
                  className="underline"
                >
                  No
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmOff(true)}
                className="text-sm text-red-500 underline"
              >
                Turn off deal
              </button>
            ))}
        </div>
      </form>
    </div>
  );
}
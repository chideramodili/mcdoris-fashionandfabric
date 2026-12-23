"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Product } from "../types/product";
import { adminSaveProduct, uploadImage } from "../lib/admin";
import Field from "./Field";
import CategorySelect from "./CategorySelect";

const inputClass =
  "w-full border border-line bg-white px-4 py-3 text-sm outline-none focus:border-black";

// Turns a date from the backend into what the date box understands.
function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();

  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [oldPrice, setOldPrice] = useState(
    product?.oldPrice ? String(product.oldPrice) : ""
  );
  const [stock, setStock] = useState(product ? String(product.stock) : "");
  const [sizes, setSizes] = useState(product?.sizes.join(", ") ?? "");
  const [soldOut, setSoldOut] = useState(product?.soldOut ?? false);
  const [saleEndsAt, setSaleEndsAt] = useState(
    toLocalInput(product?.saleEndsAt)
  );
  const [images, setImages] = useState<string[]>(
    product?.images?.length
      ? product.images
      : product?.image
      ? [product.image]
      : []
  );

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // lets you pick the same file again later
    if (files.length === 0) return;

    setError("");
    setUploading(true);
    try {
      for (const file of files) {
        const url = await uploadImage(file);
        setImages((current) => [...current, url]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function removeImage(index: number) {
    setImages(images.filter((_, i) => i !== index));
  }

  function makeMain(index: number) {
    const picked = images[index];
    setImages([picked, ...images.filter((_, i) => i !== index)]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const priceNumber = Number(price);
    const oldPriceNumber = oldPrice ? Number(oldPrice) : undefined;
    const stockNumber = Number(stock);
    const sizeList = sizes
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!(priceNumber > 0)) return setError("Enter a price above 0.");
    if (oldPriceNumber !== undefined && oldPriceNumber <= priceNumber)
      return setError("The old price must be higher than the price.");
    if (!Number.isInteger(stockNumber) || stockNumber < 0)
      return setError("Stock must be a whole number, 0 or more.");
    if (sizeList.length === 0) return setError("Add at least one size.");

    setBusy(true);
    try {
      await adminSaveProduct(
        {
          name: name.trim(),
          description: description.trim() || undefined,
          brand: brand.trim(),
          category: category.trim(),
          price: priceNumber,
          oldPrice: oldPriceNumber,
          stock: stockNumber,
          sizes: sizeList,
          soldOut: soldOut || stockNumber === 0,
          image: images[0],
          images,
          saleEndsAt: saleEndsAt
            ? new Date(saleEndsAt).toISOString()
            : undefined,
        },
        product?.id
      );
      router.push("/admin/products");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 max-w-2xl space-y-5">
      <Field label="Product name">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Bubu Gown (Red)"
          className={inputClass}
        />
      </Field>

      <Field
        label="Description"
        hint={`Shown on the product page. ${description.length} / 1000 characters`}
      >
        <textarea
          rows={5}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe the product: material, fit, care, what makes it special."
          className={`${inputClass} resize-y`}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Brand">
          <input
            required
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="e.g. McDoris"
            className={inputClass}
          />
        </Field>

        <Field label="Category" hint="Add new ones in the Categories section.">
          <CategorySelect value={category} onChange={setCategory} />
        </Field>

        <Field label="Price ($)">
          <input
            required
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="e.g. 85"
            className={inputClass}
          />
        </Field>

        <Field
          label="Old price ($)"
          hint="Only fill this if the product is on sale."
        >
          <input
            inputMode="decimal"
            value={oldPrice}
            onChange={(e) => setOldPrice(e.target.value)}
            placeholder="e.g. 110"
            className={inputClass}
          />
        </Field>

        <Field label="Stock" hint="How many are available.">
          <input
            required
            inputMode="numeric"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            placeholder="e.g. 12"
            className={inputClass}
          />
        </Field>

        <Field label="Sizes" hint="Separate with commas.">
          <input
            required
            value={sizes}
            onChange={(e) => setSizes(e.target.value)}
            placeholder="e.g. S, M, L, XL"
            className={inputClass}
          />
        </Field>
      </div>

      <Field
        label="Sale ends"
        hint="Optional. Shows a countdown on the product page."
      >
        <input
          type="datetime-local"
          value={saleEndsAt}
          onChange={(e) => setSaleEndsAt(e.target.value)}
          className={inputClass}
        />
      </Field>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={soldOut}
          onChange={(e) => setSoldOut(e.target.checked)}
        />
        Mark as sold out
      </label>

      {/* Pictures */}
      <div>
        <p className="text-sm font-semibold">Pictures</p>
        <p className="text-xs text-muted">The first picture is the main one.</p>

        <div className="mt-3 flex flex-wrap gap-3">
          {images.map((src, index) => (
            <div key={`${src}-${index}`} className="w-24">
              <img
                src={src}
                alt=""
                className="h-32 w-24 border border-line object-cover"
              />
              <p className="mt-1 text-xs">
                {index === 0 ? (
                  <span className="font-semibold">Main</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeMain(index)}
                    className="underline"
                  >
                    Make main
                  </button>
                )}
              </p>
              <button
                type="button"
                onClick={() => removeImage(index)}
                className="text-xs text-red-500 underline"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleFiles}
          className="mt-3 text-sm"
        />
        {uploading && <p className="mt-2 text-sm text-muted">Uploading...</p>}
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <button
        type="submit"
        disabled={busy || uploading}
        className="bg-lemon px-10 py-3 font-semibold disabled:opacity-60"
      >
        {busy ? "Saving..." : product ? "Save changes" : "Add product"}
      </button>
    </form>
  );
}
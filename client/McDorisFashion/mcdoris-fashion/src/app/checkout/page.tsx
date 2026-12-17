"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "../context/CartContext";
import { checkDiscount, getShippingCost } from "../lib/checkout";
import { COUNTRIES, CURRENCY } from "../lib/settings";

// One shared look for every input, so we write it only once.
const inputClass =
  "w-full border border-line px-4 py-3 text-sm outline-none focus:border-black";

export default function CheckoutPage() {
  const router = useRouter();
  const { items, loaded, subtotal, clearCart } = useCart();

  const [country, setCountry] = useState<string>(COUNTRIES[0]);
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState(0);
  const [codeMessage, setCodeMessage] = useState("");

  if (!loaded) return null;

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-7xl px-6 pb-16 text-center">
        <h1 className="text-4xl">Checkout</h1>
        <p className="mt-6 text-muted">Your cart is empty.</p>
        <Link
          href="/shop"
          className="mt-6 inline-block bg-lemon px-8 py-3 font-semibold"
        >
          Continue shopping
        </Link>
      </main>
    );
  }

  const discount = Math.round(subtotal * (percent / 100));
  const shipping = getShippingCost(country, subtotal - discount); // ASSUMED: returns a number
  const total = subtotal - discount + shipping;

  async function applyCode() {
    const result: unknown = await checkDiscount(code); // ASSUMED: returns a percent number, or an object with "percent"
    let found = 0;
    if (typeof result === "number") found = result;
    else if (result && typeof result === "object" && "percent" in result)
      found = Number((result as { percent: number }).percent);

    setPercent(found);
    setCodeMessage(found > 0 ? `Code applied: ${found}% off` : "Invalid code");
  }

  function handlePay(e: React.FormEvent) {
    e.preventDefault();
    clearCart();
    router.push("/order-confirmation?order=demo");
  }

  return (
    <main className="mx-auto max-w-7xl px-6 pb-16">
      <h1 className="text-center text-4xl">Checkout</h1>
      <p className="mt-2 text-center text-sm text-muted">
        <Link href="/">Home</Link> › <Link href="/cart">Cart</Link> › Checkout
      </p>

      <form
        onSubmit={handlePay}
        className="mt-10 grid gap-12 md:grid-cols-[3fr_2fr]"
      >
        {/* LEFT: the details */}
        <div className="space-y-4">
          <h2 className="text-2xl">Delivery details</h2>

          <input
            type="email"
            required
            placeholder="Email"
            className={inputClass}
          />

          <select
          aria-label="Country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className={inputClass}
          >
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="grid gap-4 sm:grid-cols-2">
            <input required placeholder="First name" className={inputClass} />
            <input required placeholder="Last name" className={inputClass} />
          </div>

          <input required placeholder="Address" className={inputClass} />

          <div className="grid gap-4 sm:grid-cols-2">
            <input required placeholder="City" className={inputClass} />
            <input placeholder="Postal code" className={inputClass} />
          </div>

          <input
            type="tel"
            required
            placeholder="Phone"
            className={inputClass}
          />
        </div>

        {/* RIGHT: the summary */}
        <aside className="h-fit bg-gray-50 p-6">
          <h2 className="text-2xl">Order summary</h2>

          <ul className="mt-5 divide-y divide-line">
            {items.map((item) => (
              <li key={item.key} className="flex items-center gap-4 py-3">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-16 w-14 shrink-0 object-cover"
                  />
                ) : (
                  <div className="h-16 w-14 shrink-0 bg-gray-200" />
                )}
                <div className="flex-1 text-sm">
                  <p className="font-heading font-bold">{item.name}</p>
                  <p className="text-muted">
                    Size {item.size} × {item.quantity}
                  </p>
                </div>
                <p className="text-sm">
                  {CURRENCY}
                  {(item.price * item.quantity).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Discount code"
              className={inputClass}
            />
            <button
              type="button"
              onClick={applyCode}
              className="border border-black px-5 text-sm hover:bg-black hover:text-white"
            >
              Apply
            </button>
          </div>
                             {codeMessage && (
            <div
              className={`mt-3 border px-4 py-3 text-sm ${
                percent > 0
                  ? "border-green-300 bg-green-50 text-green-700"
                  : "border-red-300 bg-red-50 text-red-600"
              }`}
            >
              {codeMessage}
            </div>
          )}
          <div className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>
                {CURRENCY}
                {subtotal.toLocaleString()}
              </span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-red-500">
                <span>Discount</span>
                <span>
                  −{CURRENCY}
                  {discount.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span>
                {shipping === 0
                  ? "Free"
                  : `${CURRENCY}${shipping.toLocaleString()}`}
              </span>
            </div>
            <div className="flex justify-between border-t border-line pt-3 font-heading text-lg font-bold">
              <span>Total</span>
              <span>
                {CURRENCY}
                {total.toLocaleString()}
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="mt-6 w-full bg-lemon py-3 font-semibold"
          >
            Pay Now
          </button>
          <p className="mt-3 text-center text-xs text-muted">
            Payment is handled on a secure page by our payment provider.
          </p>
        </aside>
      </form>
    </main>
  );
}
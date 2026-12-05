"use client";

import { useState, ChangeEvent, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "../context/CartContext";
import Button from "../components/Button";

const fields = [
  { name: "email", label: "Email address" },
  { name: "firstName", label: "First name" },
  { name: "lastName", label: "Last name" },
  { name: "address", label: "Address" },
  { name: "city", label: "City" },
  { name: "postalCode", label: "Postal code" },
  { name: "country", label: "Country / Region" },
];

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const router = useRouter();

  const [form, setForm] = useState<Record<string, string>>({
    email: "",
    firstName: "",
    lastName: "",
    address: "",
    city: "",
    postalCode: "",
    country: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function validate() {
    const newErrors: Record<string, string> = {};
    for (const field of fields) {
      if (!form[field.name].trim()) {
        newErrors[field.name] = `${field.label} is required`;
      }
    }
    if (form.email && !form.email.includes("@")) {
      newErrors.email = "Enter a valid email";
    }
    return newErrors;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      // Payment will be added later through a payment provider.
      clearCart();
      router.push("/order-confirmation");
    }
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-7xl px-6">
        <h1 className="text-3xl font-bold">Checkout</h1>
        <p className="mt-4">Your cart is empty.</p>
        <div className="mt-6">
          <Button href="/shop">Continue Shopping</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto grid max-w-7xl grid-cols-1 gap-12 lg:grid-cols-2 px-6">
      <form onSubmit={handleSubmit}>
        <h1 className="text-3xl font-bold">Checkout</h1>

        {fields.map((field) => (
          <div key={field.name} className="mt-4">
            <label className="block font-semibold">{field.label}</label>
            <input
              name={field.name}
              value={form[field.name]}
              onChange={handleChange}
              className="mt-1 w-full border px-4 py-3"
            />
            {errors[field.name] && (
              <p className="text-sm text-red-600">{errors[field.name]}</p>
            )}
          </div>
        ))}

        <button type="submit" className="mt-6 bg-black px-8 py-4 text-white">
          Place order
        </button>
      </form>

      <div>
        <h2 className="text-2xl font-bold">Order summary</h2>
        {items.map((item) => (
          <div key={item.key} className="mt-4 flex justify-between">
            <p>
              {item.name} ({item.size}/{item.color}) x {item.quantity}
            </p>
            <p>${(item.price * item.quantity).toFixed(2)}</p>
          </div>
        ))}
        <p className="mt-6 text-xl font-semibold">
          Subtotal: ${subtotal.toFixed(2)}
        </p>
      </div>
    </main>
  );
}
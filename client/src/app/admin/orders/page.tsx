"use client";

import { useEffect, useState } from "react";
import { PREVIEW } from "../../lib/admin";
import {
  AdminOrder,
  Fulfilment,
  adminGetOrders,
  adminSetFulfilment,
} from "../../lib/adminOrders";
import { CURRENCY } from "../../lib/settings";

const filters = ["all", "paid", "pending", "failed"] as const;
type Filter = (typeof filters)[number];

const stages: { value: Fulfilment; label: string }[] = [
  { value: "new", label: "New" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
];

const paymentStyle = {
  paid: "bg-green-100 text-green-700",
  pending: "bg-yellow-100 text-yellow-800",
  failed: "bg-red-100 text-red-600",
};

function money(n: number) {
  return `${CURRENCY}${n.toLocaleString()}`;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminGetOrders()
      .then((list) =>
        setOrders(
          [...list].sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )
        )
      )
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load.")
      );
  }, []);

  async function changeStage(order: AdminOrder, next: Fulfilment) {
    setError("");
    const before = order.fulfilment;

    // change the screen first
    setOrders((current) =>
      current!.map((o) => (o.id === order.id ? { ...o, fulfilment: next } : o))
    );

    try {
      await adminSetFulfilment(order.id, next);
    } catch (err) {
      // put it back if saving failed
      setOrders((current) =>
        current!.map((o) =>
          o.id === order.id ? { ...o, fulfilment: before } : o
        )
      );
      setError(err instanceof Error ? err.message : "Could not save.");
    }
  }

  const term = search.trim().toLowerCase();
  const shown =
    orders?.filter(
      (o) =>
        (filter === "all" || o.status === filter) &&
        (o.id.toLowerCase().includes(term) ||
          o.customer.name.toLowerCase().includes(term) ||
          o.customer.email.toLowerCase().includes(term))
    ) ?? [];

  return (
    <div>
      <h1 className="text-3xl">Orders</h1>

      {PREVIEW && (
        <p className="mt-4 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Preview mode: these are sample orders.
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div className="flex gap-2">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 text-sm capitalize ${
                filter === f ? "bg-lemon font-semibold" : "bg-white border border-line"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <label className="block w-full max-w-sm">
          <span className="mb-1 block text-sm font-semibold">Search</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order number, name or email"
            className="w-full border border-line bg-white px-4 py-2 text-sm outline-none focus:border-black"
          />
        </label>
      </div>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}
      {!orders && !error && <p className="mt-6 text-sm text-muted">Loading...</p>}
      {orders && orders.length === 0 && (
        <p className="mt-6 text-sm text-muted">No orders yet.</p>
      )}
      {orders && orders.length > 0 && shown.length === 0 && (
        <p className="mt-6 text-sm text-muted">No orders match.</p>
      )}

      <ul className="mt-6 divide-y divide-line border border-line bg-white">
        {shown.map((o) => (
          <li key={o.id}>
            {/* Row */}
            <div className="flex flex-wrap items-center gap-4 p-4">
              <button
                onClick={() => setOpenId(openId === o.id ? null : o.id)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="font-mono text-sm font-semibold">
                  #{o.id.slice(0, 8)}
                </p>
                <p className="text-xs text-muted">
                  {o.customer.name} ·{" "}
                  {new Date(o.createdAt).toLocaleString()}
                </p>
              </button>

              <p className="font-semibold">{money(o.total)}</p>

              <span className={`px-3 py-1 text-xs capitalize ${paymentStyle[o.status]}`}>
                {o.status}
              </span>

              <select
                value={o.fulfilment}
                disabled={o.status !== "paid"}
                onChange={(e) => changeStage(o, e.target.value as Fulfilment)}
                className="border border-line bg-white px-3 py-2 text-sm disabled:bg-gray-100 disabled:text-gray-400"
                aria-label="Delivery stage"
              >
                {stages.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Details */}
            {openId === o.id && (
              <div className="grid gap-6 bg-gray-50 p-5 text-sm md:grid-cols-2">
                <div>
                  <p className="font-heading font-bold">Customer</p>
                  <p className="mt-1">{o.customer.name}</p>
                  <p>{o.customer.email}</p>
                  <p>{o.customer.phone}</p>
                  <p className="mt-2">
                    {o.customer.address}, {o.customer.city}
                    {o.customer.postalCode ? ` ${o.customer.postalCode}` : ""}
                  </p>
                  <p>{o.customer.country}</p>
                </div>

                <div>
                  <p className="font-heading font-bold">Items</p>
                  <ul className="mt-1 space-y-1">
                    {o.items.map((item, i) => (
                      <li key={i} className="flex justify-between gap-4">
                        <span>
                          {item.name} (Size {item.size}) × {item.quantity}
                        </span>
                        <span>{money(item.price * item.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 space-y-1 border-t border-line pt-3">
                    <p className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{money(o.subtotal)}</span>
                    </p>
                    {o.discount > 0 && (
                      <p className="flex justify-between text-red-500">
                        <span>Discount</span>
                        <span>−{money(o.discount)}</span>
                      </p>
                    )}
                    <p className="flex justify-between">
                      <span>Shipping</span>
                      <span>{o.shipping === 0 ? "Free" : money(o.shipping)}</span>
                    </p>
                    <p className="flex justify-between font-bold">
                      <span>Total</span>
                      <span>{money(o.total)}</span>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
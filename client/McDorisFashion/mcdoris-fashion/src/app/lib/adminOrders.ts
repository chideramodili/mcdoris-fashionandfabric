import { PREVIEW, call } from "./admin";
import { api, dollars } from "./backend";

export type Fulfilment = "new" | "processing" | "shipped" | "delivered";

export type AdminOrder = {
  id: string;
  createdAt: string;
  status: "paid" | "pending" | "failed"; // set by the payment provider only
  fulfilment: Fulfilment;
  customer: {
    name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    postalCode?: string;
    country: string;
  };
  items: { name: string; size: string; quantity: number; price: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
};

const sampleOrders: AdminOrder[] = [
  {
    id: "a1b2c3d4e5",
    createdAt: "2026-12-08T10:30:00.000Z",
    status: "paid",
    fulfilment: "new",
    customer: { name: "Sample Customer", email: "sample@example.com", phone: "08000000000", address: "12 Sample Street", city: "Owerri", postalCode: "460001", country: "Nigeria" },
    items: [
      { name: "Bubu Gown (Red)", size: "M", quantity: 2, price: 45 },
      { name: "Corset Two-Piece", size: "S", quantity: 1, price: 85 },
    ],
    subtotal: 175,
    discount: 17,
    shipping: 0,
    total: 158,
  },
];

type Money = { amount: number };
type Summary = { number: string };
type Detail = {
  number: string;
  createdAt: string;
  paymentStatus: string;
  fulfilmentStatus: string;
  contact: { email: string; phone?: string };
  shippingAddress: { name?: string; line1?: string; line2?: string; city?: string; postalCode?: string; zip?: string; country?: string; phone?: string } | null;
  items: { name: string; variantLabel: string | null; quantity: number; unitPrice: Money }[];
  totals: { subtotal: Money; discount: Money; shipping: Money; total: Money };
};

const FROM_BACKEND: Record<string, Fulfilment> = { unfulfilled: "new", packed: "processing", shipped: "shipped", ready_for_pickup: "shipped", delivered: "delivered" };
const TO_BACKEND: Record<Fulfilment, string> = { new: "unfulfilled", processing: "packed", shipped: "shipped", delivered: "delivered" };

function toOrder(o: Detail): AdminOrder {
  const a = o.shippingAddress;
  return {
    id: o.number,
    createdAt: o.createdAt,
    status: o.paymentStatus === "paid" || o.paymentStatus === "partially_refunded" || o.paymentStatus === "refunded" ? "paid" : o.paymentStatus === "failed" ? "failed" : "pending",
    fulfilment: FROM_BACKEND[o.fulfilmentStatus] ?? "new",
    customer: {
      name: a?.name ?? "",
      email: o.contact.email,
      phone: a?.phone ?? o.contact.phone ?? "",
      address: [a?.line1, a?.line2].filter(Boolean).join(", "),
      city: a?.city ?? "",
      postalCode: a?.postalCode ?? a?.zip,
      country: a?.country ?? "",
    },
    items: o.items.map((i) => ({ name: i.name, size: i.variantLabel ?? "", quantity: i.quantity, price: dollars(i.unitPrice.amount) })),
    subtotal: dollars(o.totals.subtotal.amount),
    discount: dollars(o.totals.discount.amount),
    shipping: dollars(o.totals.shipping.amount),
    total: dollars(o.totals.total.amount),
  };
}

export async function adminGetOrders(): Promise<AdminOrder[]> {
  if (PREVIEW) return sampleOrders;
  return call(async () => {
    const list = await api<{ items: Summary[] }>("/admin/orders", { query: { limit: 50 } });
    const results = await Promise.allSettled(list.items.map((s) => api<{ order: Detail }>(`/admin/orders/${encodeURIComponent(s.number)}`).then((r) => r.order)));
    return results.flatMap((r) => (r.status === "fulfilled" ? [toOrder(r.value)] : []));
  });
}

export async function adminSetFulfilment(id: string, fulfilment: Fulfilment): Promise<void> {
  if (PREVIEW) return;
  await call(() => api(`/admin/orders/${encodeURIComponent(id)}/fulfilment`, { method: "POST", body: { status: TO_BACKEND[fulfilment] } }));
}

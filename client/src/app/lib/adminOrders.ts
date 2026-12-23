import { PREVIEW, request, jsonOptions } from "./admin";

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
    customer: {
      name: "Sample Customer",
      email: "sample@example.com",
      phone: "08000000000",
      address: "12 Sample Street",
      city: "Owerri",
      postalCode: "460001",
      country: "Nigeria",
    },
    items: [
      { name: "Bubu Gown (Red)", size: "M", quantity: 2, price: 45 },
      { name: "Corset Two-Piece", size: "S", quantity: 1, price: 85 },
    ],
    subtotal: 175,
    discount: 17,
    shipping: 0,
    total: 158,
  },
  {
    id: "f6g7h8i9j0",
    createdAt: "2026-12-09T08:05:00.000Z",
    status: "pending",
    fulfilment: "new",
    customer: {
      name: "Another Customer",
      email: "another@example.com",
      phone: "08111111111",
      address: "5 Test Road",
      city: "Lagos",
      country: "Nigeria",
    },
    items: [{ name: "Black Corset", size: "L", quantity: 1, price: 60 }],
    subtotal: 60,
    discount: 0,
    shipping: 10,
    total: 70,
  },
];

export async function adminGetOrders(): Promise<AdminOrder[]> {
  if (PREVIEW) return sampleOrders;
  return request("/admin/orders");
}

export async function adminSetFulfilment(
  id: string,
  fulfilment: Fulfilment
): Promise<void> {
  if (PREVIEW) return;
  await request(
    `/admin/orders/${encodeURIComponent(id)}/fulfilment`,
    jsonOptions("PUT", { fulfilment })
  );
}
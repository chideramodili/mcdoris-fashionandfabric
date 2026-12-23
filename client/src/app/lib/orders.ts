export type OrderStatus = "paid" | "pending" | "failed";

export type Order = {
  id: string;
  status: OrderStatus;
  total: number;
  email: string;
  items: { name: string; quantity: number; price: number }[];
};

const API_URL = process.env.API_URL;

export async function getOrder(id: string): Promise<Order | null> {
  if (!API_URL) {
    // Temporary demo order, used only until the backend exists.
    return {
      id: "DEMO-1001",
      status: "paid",
      total: 110,
      email: "you@example.com",
      items: [{ name: "Demo item", quantity: 1, price: 100 }],
    };
  }

  if (!id) return null;

  try {
    const response = await fetch(
      `${API_URL}/orders/${encodeURIComponent(id)}`,
      { cache: "no-store" }
    );
    if (!response.ok) return null;
    return response.json();
  } catch {
    return null;
  }
}
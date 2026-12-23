import { WHATSAPP_ORDER_NUMBER } from "./settings";

export type OrderSettings = { whatsapp: string; message: string };

export const DEFAULT_ORDER_SETTINGS: OrderSettings = {
  whatsapp: WHATSAPP_ORDER_NUMBER,
  message: "Hello McDoris, I'd like to order this: {product}\n{link}",
};

const API = process.env.NEXT_PUBLIC_API_URL;
const KEY = "mcdoris-order-settings";

// Swap {product} and {link} for the real values
export function fillMessage(message: string, product: string, link: string) {
  return message.split("{product}").join(product).split("{link}").join(link);
}

export async function getOrderSettings(): Promise<OrderSettings> {
  // No backend yet: use what was saved in this browser (for testing)
  if (!API) {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) return { ...DEFAULT_ORDER_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_ORDER_SETTINGS;
  }

  try {
    const res = await fetch(`${API}/order-settings`);
    if (!res.ok) return DEFAULT_ORDER_SETTINGS;
    const data = await res.json();
    return {
      whatsapp: String(data.whatsapp || DEFAULT_ORDER_SETTINGS.whatsapp),
      message: String(data.message || DEFAULT_ORDER_SETTINGS.message),
    };
  } catch {
    return DEFAULT_ORDER_SETTINGS;
  }
}

export async function saveOrderSettings(settings: OrderSettings): Promise<void> {
  if (!API) {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return;
  }

  const res = await fetch(`${API}/admin/order-settings`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });

  if (!res.ok) {
    let message = "Could not save. Please try again.";
    try {
      const data = await res.json();
      if (data.message) message = data.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
}
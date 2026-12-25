import { WHATSAPP_ORDER_NUMBER } from "./settings";
import { api, ApiError } from "./backend";

export type OrderSettings = { whatsapp: string; message: string };

export const DEFAULT_ORDER_SETTINGS: OrderSettings = {
  whatsapp: WHATSAPP_ORDER_NUMBER,
  message: "Hello McDoris, I'd like to order this: {product}\n{link}",
};

const CONNECTED = Boolean(process.env.NEXT_PUBLIC_API_URL || process.env.API_URL);
const KEY = "mcdoris-order-settings";

// Swap {product} and {link} for the real values
export function fillMessage(message: string, product: string, link: string) {
  return message.split("{product}").join(product).split("{link}").join(link);
}

export async function getOrderSettings(): Promise<OrderSettings> {
  // No backend yet: use what was saved in this browser (for testing)
  if (!CONNECTED) {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) return { ...DEFAULT_ORDER_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_ORDER_SETTINGS;
  }

  try {
    const res = await api<{ items: { whatsapp: string; message: string }[] }>("/content/order_whatsapp", { revalidate: 10 });
    const saved = res.items[0];
    return {
      whatsapp: String(saved?.whatsapp || DEFAULT_ORDER_SETTINGS.whatsapp),
      message: String(saved?.message || DEFAULT_ORDER_SETTINGS.message),
    };
  } catch {
    return DEFAULT_ORDER_SETTINGS;
  }
}

export async function saveOrderSettings(settings: OrderSettings): Promise<void> {
  if (!CONNECTED) {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return;
  }

  try {
    const data = { whatsapp: settings.whatsapp.replace(/\D/g, ""), message: settings.message.trim() };
    const existing = await api<{ items: { id: string }[] }>("/admin/content/order_whatsapp");
    if (existing.items[0]) await api(`/admin/content/order_whatsapp/${existing.items[0].id}`, { method: "PATCH", body: { data } });
    else await api("/admin/content/order_whatsapp", { method: "POST", body: { data, active: true } });
  } catch (err) {
    if (err instanceof ApiError) {
      const first = Object.entries(err.fields)[0];
      if (err.status === 422 && first) throw new Error(`${first[0] === "message" ? "Message" : "WhatsApp number"}: ${first[1]}`);
      if (err.status === 401 || err.status === 403) throw new Error("Your admin session has ended. Sign in again.");
      throw new Error(err.message);
    }
    throw new Error("Could not save. Please try again.");
  }
}

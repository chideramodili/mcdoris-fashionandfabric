import { esc, layout, ORANGE, type Shop } from "./templates";

export type StockAlert = { id: string; name: string; code?: string | null; level: "low" | "out"; left: number; unit: string };

export function stockAlertMessage(a: StockAlert, shop: Shop, appUrl: string): { subject: string; html: string; text: string } {
  const label = a.code ? `${a.name} (${a.code})` : a.name;
  const link = `${appUrl}/admin/products/${encodeURIComponent(a.id)}`;
  const subject = a.level === "out" ? `Sold out: ${label}` : `Running low: ${label}`;
  const line = a.level === "out" ? `<strong>${esc(label)}</strong> is sold out and now shows as out of stock on the website.` : `<strong>${esc(label)}</strong> is running low: about ${esc(a.left)} ${esc(a.unit)} left.`;
  const body = `<p style="font-size:15px">${line}</p><p><a href="${esc(link)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">Update stock</a></p>`;
  const text = `${a.level === "out" ? "Sold out" : "Running low"}: ${label}${a.level === "low" ? ` (about ${a.left} ${a.unit} left)` : ""}\n${link}`;
  return { subject, html: layout(shop, a.level === "out" ? "Item sold out" : "Item running low", body, esc(shop.name)), text };
}

import { formatUSD } from "../money";
import type { IOrder } from "../../models/Order";

export type Lang = "en" | "es";
export type Shop = { name: string; email: string; phones: string[]; whatsapp: string };

/** Everything that comes from a customer or the database goes through this before it enters HTML. */
export function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Only http(s) links are allowed in a tracking link. */
function safeUrl(u?: string): string | null {
  if (!u) return null;
  try {
    const p = new URL(u);
    return p.protocol === "https:" || p.protocol === "http:" ? p.toString() : null;
  } catch {
    return null;
  }
}

const T = {
  en: {
    confirmSubject: (n: string) => `Order ${n} confirmed`,
    confirmTitle: "Thank you for your order!",
    confirmIntro: (name: string) => `Hi ${name}, we have received your payment and your order is confirmed.`,
    shippedSubject: (n: string) => `Order ${n} is on its way`,
    shippedTitle: "Your order has shipped",
    shippedIntro: (name: string) => `Hi ${name}, good news: your order is on its way.`,
    pickupSubject: (n: string) => `Order ${n} is ready for pickup`,
    pickupTitle: "Your order is ready for pickup",
    pickupIntro: (name: string) => `Hi ${name}, your order is ready to collect at our store.`,
    order: "Order",
    item: "Item",
    qty: "Qty",
    price: "Price",
    subtotal: "Subtotal",
    discount: "Discount",
    shipping: "Shipping",
    total: "Total",
    shipTo: "Shipping to",
    method: "Delivery method",
    tracking: "Tracking",
    trackLink: "Track your package",
    trackOrder: "Track your order",
    final: "All sales are final.",
    questions: "Questions? Contact us at",
    staffSubject: (n: string, t: string) => `New order ${n} (${t})`,
    staffTitle: "New paid order",
  },
  es: {
    confirmSubject: (n: string) => `Pedido ${n} confirmado`,
    confirmTitle: "¡Gracias por su pedido!",
    confirmIntro: (name: string) => `Hola ${name}, hemos recibido su pago y su pedido está confirmado.`,
    shippedSubject: (n: string) => `Su pedido ${n} va en camino`,
    shippedTitle: "Su pedido ha sido enviado",
    shippedIntro: (name: string) => `Hola ${name}, buenas noticias: su pedido va en camino.`,
    pickupSubject: (n: string) => `Su pedido ${n} está listo para recoger`,
    pickupTitle: "Su pedido está listo para recoger",
    pickupIntro: (name: string) => `Hola ${name}, su pedido está listo para recoger en nuestra tienda.`,
    order: "Pedido",
    item: "Artículo",
    qty: "Cant.",
    price: "Precio",
    subtotal: "Subtotal",
    discount: "Descuento",
    shipping: "Envío",
    total: "Total",
    shipTo: "Enviar a",
    method: "Método de entrega",
    tracking: "Seguimiento",
    trackLink: "Rastrear su paquete",
    trackOrder: "Consultar su pedido",
    final: "Todas las ventas son finales.",
    questions: "¿Preguntas? Escríbanos a",
    staffSubject: (n: string, t: string) => `Nuevo pedido ${n} (${t})`,
    staffTitle: "Nuevo pedido pagado",
  },
} as const;

export const ORANGE = "#F57C00";
const GREEN = "#9BCB2C";

export function layout(shop: Shop, title: string, body: string, footer: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f6f6f4;font-family:Arial,Helvetica,sans-serif;color:#222">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:8px;overflow:hidden">
<tr><td style="background:${ORANGE};padding:18px 24px;color:#fff;font-size:20px;font-weight:bold">${esc(shop.name)}</td></tr>
<tr><td style="height:4px;background:${GREEN}"></td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 12px;font-size:22px">${esc(title)}</h1>${body}</td></tr>
<tr><td style="padding:16px 24px;background:#fafafa;font-size:12px;color:#666">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function itemsTable(o: IOrder, t: (typeof T)[Lang]): string {
  const rows = o.items
    .map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(i.name)}${i.variantLabel ? ` <span style="color:#666">(${esc(i.variantLabel)})</span>` : ""}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center">${esc(i.quantity)}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">${esc(formatUSD(i.lineTotalCents))}</td></tr>`)
    .join("");
  const line = (label: string, cents: number) => `<tr><td colspan="2" style="padding:4px 0;text-align:right;color:#555">${esc(label)}</td><td style="padding:4px 0;text-align:right">${esc(formatUSD(cents))}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:16px 0">
<tr><th align="left" style="padding-bottom:6px;border-bottom:2px solid #ddd">${t.item}</th><th style="padding-bottom:6px;border-bottom:2px solid #ddd">${t.qty}</th><th align="right" style="padding-bottom:6px;border-bottom:2px solid #ddd">${t.price}</th></tr>
${rows}${line(t.subtotal, o.totals.subtotalCents)}${o.totals.discountCents ? line(t.discount, -o.totals.discountCents) : ""}${line(t.shipping, o.totals.shippingCents)}${o.totals.taxCents ? line(o.totals.taxLabel || "Tax", o.totals.taxCents) : ""}
<tr><td colspan="2" style="padding:8px 0;text-align:right;font-weight:bold">${t.total}</td><td style="padding:8px 0;text-align:right;font-weight:bold">${esc(formatUSD(o.totals.totalCents))}</td></tr></table>`;
}

function addressBlock(o: IOrder, t: (typeof T)[Lang]): string {
  const a = o.shippingAddress;
  const where = a
    ? `${esc(a.name)}<br>${esc(a.line1)}${a.line2 ? "<br>" + esc(a.line2) : ""}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.postalCode)}<br>${esc(a.country)}`
    : esc(o.shippingMethod.label);
  return `<p style="font-size:14px;line-height:1.5"><strong>${t.shipTo}:</strong><br>${where}</p><p style="font-size:14px"><strong>${t.method}:</strong> ${esc(o.shippingMethod.label)}</p>`;
}

function contactLine(shop: Shop, t: (typeof T)[Lang]): string {
  const bits = [shop.email, shop.phones[0], shop.whatsapp ? `WhatsApp ${shop.whatsapp}` : ""].filter(Boolean).map(esc).join(" · ");
  return `${t.final} ${bits ? `${t.questions} ${bits}` : ""}`;
}

type Out = { subject: string; html: string; text: string };

export function orderConfirmation(o: IOrder, shop: Shop, appUrl: string): Out {
  const t = T[o.language];
  const name = o.shippingAddress?.name ?? o.contact.email;
  const link = `${appUrl}/order/track?number=${encodeURIComponent(o.number)}`;
  const body = `<p style="font-size:15px">${esc(t.confirmIntro(name))}</p><p style="font-size:14px"><strong>${t.order} ${esc(o.number)}</strong></p>${itemsTable(o, t)}${addressBlock(o, t)}<p><a href="${esc(link)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">${t.trackOrder}</a></p>`;
  const text = `${t.confirmIntro(name)}\n${t.order} ${o.number}\n${o.items.map((i) => `- ${i.name} x ${i.quantity}: ${formatUSD(i.lineTotalCents)}`).join("\n")}\n${t.total}: ${formatUSD(o.totals.totalCents)}\n${link}\n${t.final}`;
  return { subject: t.confirmSubject(o.number), html: layout(shop, t.confirmTitle, body, contactLine(shop, t)), text };
}

export function orderShipped(o: IOrder, shop: Shop, appUrl: string): Out {
  const t = T[o.language];
  const pickup = o.shippingMethod.type === "pickup";
  const name = o.shippingAddress?.name ?? o.contact.email;
  const trackUrl = safeUrl(o.tracking?.url);
  const trackingHtml = o.tracking?.number
    ? `<p style="font-size:14px"><strong>${t.tracking}:</strong> ${esc(o.tracking.carrier ?? "")} ${esc(o.tracking.number)}${trackUrl ? ` — <a href="${esc(trackUrl)}">${t.trackLink}</a>` : ""}</p>`
    : "";
  const link = `${appUrl}/order/track?number=${encodeURIComponent(o.number)}`;
  const intro = pickup ? t.pickupIntro(name) : t.shippedIntro(name);
  const title = pickup ? t.pickupTitle : t.shippedTitle;
  const body = `<p style="font-size:15px">${esc(intro)}</p><p style="font-size:14px"><strong>${t.order} ${esc(o.number)}</strong></p>${trackingHtml}${addressBlock(o, t)}<p><a href="${esc(link)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">${t.trackOrder}</a></p>`;
  const text = `${intro}\n${t.order} ${o.number}\n${o.tracking?.number ? `${t.tracking}: ${o.tracking.carrier ?? ""} ${o.tracking.number} ${trackUrl ?? ""}\n` : ""}${link}`;
  return { subject: pickup ? t.pickupSubject(o.number) : t.shippedSubject(o.number), html: layout(shop, title, body, contactLine(shop, t)), text };
}

/** Staff alert: always English. */
export function staffNewOrder(o: IOrder, shop: Shop, appUrl: string): Out {
  const t = T.en;
  const link = `${appUrl}/admin/orders/${encodeURIComponent(o.number)}`;
  const body = `<p style="font-size:15px">${t.order} <strong>${esc(o.number)}</strong> — ${esc(o.contact.email)}${o.contact.phone ? " · " + esc(o.contact.phone) : ""}</p>${itemsTable(o, t)}${addressBlock(o, t)}${o.notes ? `<p style="font-size:14px"><strong>Customer note:</strong> ${esc(o.notes)}</p>` : ""}<p><a href="${esc(link)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none">Open order</a></p>`;
  const text = `New paid order ${o.number} (${formatUSD(o.totals.totalCents)})\n${o.items.map((i) => `- ${i.name} x ${i.quantity}`).join("\n")}\n${link}`;
  return { subject: t.staffSubject(o.number, formatUSD(o.totals.totalCents)), html: layout(shop, t.staffTitle, body, esc(shop.name)), text };
}

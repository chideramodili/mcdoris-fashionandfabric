import type { Lang } from "../catalogue";

export type MessageEvent = "order_confirmed" | "order_shipped" | "booking_confirmed" | "booking_reminder";

/**
 * Wording for SMS (free text) and the variables for WhatsApp templates.
 * WhatsApp does not allow free text to customers outside a 24-hour window, so each event needs a template approved
 * by Meta; the exact wording to submit is in docs/MESSAGING.md and must match what is written here.
 */
export type MessageData = { shop: string; number: string; total?: string; link?: string; carrier?: string; tracking?: string; service?: string; when?: string };

const clean = (s: string | undefined) => (s ?? "").replace(/[\r\n\t]+/g, " ").slice(0, 200);

export function smsText(event: MessageEvent, lang: Lang, d: MessageData): string {
  const n = clean(d.number);
  const shop = clean(d.shop);
  const es = lang === "es";
  switch (event) {
    case "order_confirmed":
      return es ? `${shop}: ¡Gracias! Su pedido ${n} está confirmado. Total ${clean(d.total)}. Seguimiento: ${clean(d.link)}` : `${shop}: Thank you! Order ${n} is confirmed. Total ${clean(d.total)}. Track it: ${clean(d.link)}`;
    case "order_shipped":
      return es
        ? `${shop}: Su pedido ${n} está en camino.${d.tracking ? ` ${clean(d.carrier)} ${clean(d.tracking)}.` : ""} Detalles: ${clean(d.link)}`
        : `${shop}: Your order ${n} is on its way.${d.tracking ? ` ${clean(d.carrier)} ${clean(d.tracking)}.` : ""} Details: ${clean(d.link)}`;
    case "booking_confirmed":
      return es ? `${shop}: Cita ${n} confirmada: ${clean(d.service)}, ${clean(d.when)}.` : `${shop}: Booking ${n} confirmed: ${clean(d.service)}, ${clean(d.when)}.`;
    case "booking_reminder":
      return es ? `${shop}: Recordatorio: ${clean(d.service)} ${clean(d.when)}. Cita ${n}.` : `${shop}: Reminder: ${clean(d.service)} on ${clean(d.when)}. Booking ${n}.`;
  }
}

/** Numbered variables {{1}}, {{2}}, ... in the order the WhatsApp template uses them. */
export function whatsappVariables(event: MessageEvent, d: MessageData): Record<string, string> {
  switch (event) {
    case "order_confirmed":
      return { "1": clean(d.number), "2": clean(d.total), "3": clean(d.link) };
    case "order_shipped":
      return { "1": clean(d.number), "2": clean(`${d.carrier ?? ""} ${d.tracking ?? ""}`.trim() || "-"), "3": clean(d.link) };
    case "booking_confirmed":
      return { "1": clean(d.service), "2": clean(d.when), "3": clean(d.number) };
    case "booking_reminder":
      return { "1": clean(d.service), "2": clean(d.when) };
  }
}

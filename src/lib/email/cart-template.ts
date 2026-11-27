import { esc, layout, ORANGE, type Lang, type Shop } from "./templates";

type Out = { subject: string; html: string; text: string };
export type CartMail = { name?: string; lines: { name: string; variant?: string; quantity: number; total: string }[]; subtotal: string; cartUrl: string; unsubscribeUrl: string; couponCode?: string };

const T = {
  en: {
    subject: "You left something in your cart",
    title: "Still thinking it over?",
    hi: (n?: string) => (n ? `Hi ${n},` : "Hi,"),
    intro: "The items below are still waiting for you.",
    qty: "Qty",
    subtotal: "Subtotal",
    button: "Return to my cart",
    code: (c: string) => `Use code ${c} at checkout.`,
    stock: "Items are not reserved until you check out.",
    why: "You are receiving this because you agreed to updates from us.",
    unsub: "Unsubscribe",
  },
  es: {
    subject: "Dejó algo en su carrito",
    title: "¿Lo sigue pensando?",
    hi: (n?: string) => (n ? `Hola ${n},` : "Hola,"),
    intro: "Los artículos de abajo siguen esperándole.",
    qty: "Cant.",
    subtotal: "Subtotal",
    button: "Volver a mi carrito",
    code: (c: string) => `Use el código ${c} al pagar.`,
    stock: "Los artículos no se reservan hasta que pague.",
    why: "Recibe este correo porque aceptó recibir novedades nuestras.",
    unsub: "Cancelar suscripción",
  },
} as const;

export function abandonedCartMessage(shop: Shop, lang: Lang, c: CartMail): Out {
  const t = T[lang];
  const rows = c.lines.map((l) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(l.name)}${l.variant ? ` <span style="color:#666">(${esc(l.variant)})</span>` : ""}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:center">${esc(l.quantity)}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right">${esc(l.total)}</td></tr>`).join("");
  const body = `<p style="font-size:15px">${esc(t.hi(c.name))}<br>${esc(t.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:12px 0"><tr><th align="left" style="border-bottom:2px solid #ddd">&nbsp;</th><th style="border-bottom:2px solid #ddd">${esc(t.qty)}</th><th align="right" style="border-bottom:2px solid #ddd">&nbsp;</th></tr>${rows}<tr><td colspan="2" style="padding:8px 0;text-align:right;font-weight:bold">${esc(t.subtotal)}</td><td style="padding:8px 0;text-align:right;font-weight:bold">${esc(c.subtotal)}</td></tr></table>
${c.couponCode ? `<p style="font-size:15px"><strong>${esc(t.code(c.couponCode))}</strong></p>` : ""}
<p><a href="${esc(c.cartUrl)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:12px 20px;border-radius:4px;text-decoration:none">${esc(t.button)}</a></p><p style="font-size:13px;color:#555">${esc(t.stock)}</p>`;
  const footer = `${esc(t.why)} <a href="${esc(c.unsubscribeUrl)}">${esc(t.unsub)}</a>`;
  const text = `${t.hi(c.name)}\n${t.intro}\n${c.lines.map((l) => `- ${l.name} x ${l.quantity}: ${l.total}`).join("\n")}\n${t.subtotal}: ${c.subtotal}\n${c.couponCode ? t.code(c.couponCode) + "\n" : ""}${c.cartUrl}\n\n${t.why}\n${t.unsub}: ${c.unsubscribeUrl}`;
  return { subject: t.subject, html: layout(shop, t.title, body, footer), text };
}

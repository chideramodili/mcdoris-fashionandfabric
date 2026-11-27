import { esc, layout, ORANGE, type Lang, type Shop } from "./templates";
import { markdownToEmailHtml, markdownToText } from "./markdown-email";

type Out = { subject: string; html: string; text: string };

const T = {
  en: {
    confirmSubject: "Please confirm your subscription",
    confirmTitle: "One more step",
    confirmBody: "Please confirm that you want to receive news and offers from us.",
    confirmButton: "Yes, subscribe me",
    confirmIgnore: "If you did not ask for this, ignore this email and nothing will happen.",
    welcomeSubject: "Welcome to the family",
    welcomeTitle: "You are subscribed",
    welcomeBody: "Thank you for joining us.",
    welcomeCode: (pct: number, days: number) => `Here is ${pct}% off your next order. It works once and is valid for ${days} days.`,
    why: "You are receiving this because you subscribed to our newsletter.",
    unsub: "Unsubscribe",
  },
  es: {
    confirmSubject: "Por favor confirme su suscripción",
    confirmTitle: "Un paso más",
    confirmBody: "Por favor confirme que desea recibir novedades y ofertas de nosotros.",
    confirmButton: "Sí, suscribirme",
    confirmIgnore: "Si usted no lo solicitó, ignore este correo y no pasará nada.",
    welcomeSubject: "Bienvenido a la familia",
    welcomeTitle: "Ya está suscrito",
    welcomeBody: "Gracias por unirse a nosotros.",
    welcomeCode: (pct: number, days: number) => `Aquí tiene ${pct}% de descuento en su próximo pedido. Se puede usar una vez y es válido por ${days} días.`,
    why: "Recibe este correo porque se suscribió a nuestro boletín.",
    unsub: "Cancelar suscripción",
  },
} as const;

const button = (href: string, label: string) => `<p><a href="${esc(href)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:12px 20px;border-radius:4px;text-decoration:none">${esc(label)}</a></p>`;

export function confirmSubscriptionMessage(shop: Shop, lang: Lang, link: string): Out {
  const t = T[lang];
  const html = layout(shop, t.confirmTitle, `<p style="font-size:15px">${esc(t.confirmBody)}</p>${button(link, t.confirmButton)}<p style="font-size:13px;color:#555">${esc(t.confirmIgnore)}</p>`, esc(shop.name));
  return { subject: t.confirmSubject, html, text: `${t.confirmBody}\n${link}\n\n${t.confirmIgnore}` };
}

export function welcomeMessage(shop: Shop, lang: Lang, unsubscribeUrl: string, coupon?: { code: string; percentOff: number; validDays: number }): Out {
  const t = T[lang];
  const offer = coupon ? `<p style="font-size:15px">${esc(t.welcomeCode(coupon.percentOff, coupon.validDays))}</p><p style="font-size:22px;font-weight:bold;letter-spacing:2px">${esc(coupon.code)}</p>` : "";
  const footer = `${esc(t.why)} <a href="${esc(unsubscribeUrl)}">${esc(t.unsub)}</a>`;
  const html = layout(shop, t.welcomeTitle, `<p style="font-size:15px">${esc(t.welcomeBody)}</p>${offer}`, footer);
  return { subject: t.welcomeSubject, html, text: `${t.welcomeBody}\n${coupon ? `${t.welcomeCode(coupon.percentOff, coupon.validDays)}\n${coupon.code}\n` : ""}\n${t.why}\n${t.unsub}: ${unsubscribeUrl}` };
}

export function campaignMessage(shop: Shop, lang: Lang, subject: string, bodyMarkdown: string, unsubscribeUrl: string): Out {
  const t = T[lang];
  const footer = `${esc(t.why)} <a href="${esc(unsubscribeUrl)}">${esc(t.unsub)}</a><br>${esc(shop.name)}`;
  return { subject, html: layout(shop, subject, markdownToEmailHtml(bodyMarkdown), footer), text: `${markdownToText(bodyMarkdown)}\n\n${t.why}\n${t.unsub}: ${unsubscribeUrl}` };
}

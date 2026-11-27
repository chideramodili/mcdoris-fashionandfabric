import { esc, layout, ORANGE, type Lang, type Shop } from "./templates";
import { formatLocal } from "../time";

type Out = { subject: string; html: string; text: string };
export type BookingMail = { number: string; serviceName: string; start: Date; customerName: string; customerEmail?: string; customerPhone?: string; notes?: string; status: "pending" | "confirmed" | "cancelled" };

const T = {
  en: {
    confirmedSubject: (n: string) => `Booking confirmed: ${n}`,
    pendingSubject: (n: string) => `Booking received: ${n}`,
    cancelledSubject: (n: string) => `Booking cancelled: ${n}`,
    reminderSubject: (n: string) => `Reminder: your appointment tomorrow (${n})`,
    confirmedTitle: "Your booking is confirmed",
    pendingTitle: "We received your booking",
    cancelledTitle: "Your booking was cancelled",
    reminderTitle: "See you soon",
    hi: (n: string) => `Hi ${n},`,
    confirmedIntro: "Your appointment is confirmed.",
    pendingIntro: "We received your request. We will confirm it shortly.",
    cancelledIntro: "This appointment has been cancelled.",
    reminderIntro: "A friendly reminder of your appointment.",
    service: "Service", when: "When", ref: "Booking number",
    manage: "View or cancel your booking",
    policy: (h: number) => `You can cancel online up to ${h} hours before your appointment. After that, please call or WhatsApp us.`,
    questions: "Questions?",
    staffSubject: (n: string) => `New booking ${n}`,
    staffTitle: "New booking",
    contact: "Contact", notes: "Notes",
  },
  es: {
    confirmedSubject: (n: string) => `Cita confirmada: ${n}`,
    pendingSubject: (n: string) => `Cita recibida: ${n}`,
    cancelledSubject: (n: string) => `Cita cancelada: ${n}`,
    reminderSubject: (n: string) => `Recordatorio: su cita es mañana (${n})`,
    confirmedTitle: "Su cita está confirmada",
    pendingTitle: "Recibimos su solicitud de cita",
    cancelledTitle: "Su cita fue cancelada",
    reminderTitle: "Hasta pronto",
    hi: (n: string) => `Hola ${n},`,
    confirmedIntro: "Su cita está confirmada.",
    pendingIntro: "Recibimos su solicitud. La confirmaremos en breve.",
    cancelledIntro: "Esta cita ha sido cancelada.",
    reminderIntro: "Un recordatorio amable de su cita.",
    service: "Servicio", when: "Cuándo", ref: "Número de cita",
    manage: "Ver o cancelar su cita",
    policy: (h: number) => `Puede cancelar en línea hasta ${h} horas antes de su cita. Después, llámenos o escríbanos por WhatsApp.`,
    questions: "¿Preguntas?",
    staffSubject: (n: string) => `Nueva cita ${n}`,
    staffTitle: "Nueva cita",
    contact: "Contacto", notes: "Notas",
  },
} as const;

const row = (k: string, v: string) => `<tr><td style="padding:6px 12px 6px 0;color:#666">${esc(k)}</td><td style="padding:6px 0"><strong>${esc(v)}</strong></td></tr>`;

export function customerBookingMessage(kind: "confirmed" | "pending" | "cancelled" | "reminder", b: BookingMail, shop: Shop, lang: Lang, tz: string, manageLink: string, cancelHours: number): Out {
  const t = T[lang];
  const when = formatLocal(b.start, tz, lang);
  const subject = kind === "confirmed" ? t.confirmedSubject(b.number) : kind === "pending" ? t.pendingSubject(b.number) : kind === "cancelled" ? t.cancelledSubject(b.number) : t.reminderSubject(b.number);
  const title = kind === "confirmed" ? t.confirmedTitle : kind === "pending" ? t.pendingTitle : kind === "cancelled" ? t.cancelledTitle : t.reminderTitle;
  const intro = kind === "confirmed" ? t.confirmedIntro : kind === "pending" ? t.pendingIntro : kind === "cancelled" ? t.cancelledIntro : t.reminderIntro;
  const showManage = kind === "confirmed" || kind === "pending";
  const bits = [shop.email, shop.phones[0], shop.whatsapp ? `WhatsApp ${shop.whatsapp}` : ""].filter(Boolean).map(esc).join(" · ");
  const body = `<p style="font-size:15px">${esc(t.hi(b.customerName))}<br>${esc(intro)}</p>
<table role="presentation" style="font-size:14px">${row(t.service, b.serviceName)}${row(t.when, when)}${row(t.ref, b.number)}</table>
${showManage ? `<p><a href="${esc(manageLink)}" style="display:inline-block;background:${ORANGE};color:#fff;padding:12px 20px;border-radius:4px;text-decoration:none">${esc(t.manage)}</a></p><p style="font-size:13px;color:#555">${esc(t.policy(cancelHours))}</p>` : ""}`;
  return {
    subject,
    html: layout(shop, title, body, bits ? `${esc(t.questions)} ${bits}` : ""),
    text: `${t.hi(b.customerName)}\n${intro}\n${t.service}: ${b.serviceName}\n${t.when}: ${when}\n${t.ref}: ${b.number}\n${showManage ? `${manageLink}\n${t.policy(cancelHours)}` : ""}`,
  };
}

export function staffBookingMessage(b: BookingMail, shop: Shop, tz: string): Out {
  const t = T.en;
  const when = formatLocal(b.start, tz, "en");
  const body = `<table role="presentation" style="font-size:14px">${row(t.service, b.serviceName)}${row(t.when, when)}${row(t.ref, b.number)}${row("Name", b.customerName)}${row(t.contact, [b.customerEmail, b.customerPhone].filter(Boolean).join(" · "))}${b.notes ? row(t.notes, b.notes) : ""}${row("Status", b.status)}</table>`;
  return { subject: t.staffSubject(b.number), html: layout(shop, t.staffTitle, body, ""), text: `${t.staffTitle} ${b.number}\n${b.serviceName}\n${when}\n${b.customerName} ${b.customerEmail ?? ""} ${b.customerPhone ?? ""}\n${b.notes ?? ""}` };
}

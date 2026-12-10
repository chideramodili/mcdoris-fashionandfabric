import { connectDb } from "./db";
import { getEnv } from "./env";
import { getSettings } from "./settings";
import { sendEmail } from "./email/send";
import { orderConfirmation, orderShipped, staffNewOrder } from "./email/templates";
import { customerBookingMessage, staffBookingMessage } from "./email/booking-templates";
import { pick } from "./catalogue";
import { orderAwaitingZelle, staffZelleOrder } from "./email/zelle-templates";
import { stockAlertMessage, type StockAlert } from "./email/stock-alert-template";
import { contactMessage } from "./email/contact-template";
import type { IBooking } from "../models/Booking";
import { sendMessage, sendStaffSms, type Channel } from "./messaging";
import type { MessageData, MessageEvent } from "./messaging/templates";
import { normalizePhone } from "./phone";
import { formatLocal } from "./time";
import { Notification } from "../models/Notification";
import type { IOrder } from "../models/Order";

export type NotificationType = "order_confirmation" | "order_shipped" | "staff_new_order" | "verify_email" | "password_reset" | "booking_confirmation" | "booking_cancelled" | "booking_reminder" | "staff_new_booking" | "contact_message" | "newsletter_confirm" | "newsletter_welcome" | "newsletter_campaign" | "staff_stock_alert" | "order_awaiting_zelle" | "staff_zelle_order";

async function deliver(order: IOrder | null, type: NotificationType, to: string, build: () => { subject: string; html: string; text: string }) {
  let result;
  try {
    result = await sendEmail({ to, ...build() });
  } catch (err) {
    result = { ok: false as const, error: err instanceof Error ? err.message : "Unknown error" };
  }
  try {
    await connectDb();
    await Notification.create({
      order: order?._id,
      type,
      to,
      status: result.ok ? "sent" : "failed",
      error: result.ok ? undefined : result.error,
      providerId: result.ok ? result.id : undefined,
    });
  } catch (err) {
    console.error("Could not record notification:", err);
  }
  if (!result.ok) console.error(`Email ${type} for ${order?.number ?? to} failed: ${result.error}`);
  return result.ok;
}

/** Customer confirmation plus the shop's own new-order alert. A failed email never affects the order. */
export async function notifyOrderPaid(order: IOrder): Promise<void> {
  const settings = await getSettings();
  const shop = settings.store;
  const appUrl = getEnv().APP_URL;
  await deliver(order, "order_confirmation", order.contact.email, () => orderConfirmation(order, shop, appUrl));
  await sendOrderTexts(order, "order_confirmed", shop.name, appUrl);
  for (const to of alertEmails(shop)) await deliver(order, "staff_new_order", to, () => staffNewOrder(order, shop, appUrl));
}

export async function notifyShipped(order: IOrder): Promise<boolean> {
  const settings = await getSettings();
  const ok = await deliver(order, "order_shipped", order.contact.email, () => orderShipped(order, settings.store, getEnv().APP_URL));
  await sendOrderTexts(order, "order_shipped", settings.store.name, getEnv().APP_URL);
  return ok;
}

export async function resendConfirmation(order: IOrder): Promise<boolean> {
  const settings = await getSettings();
  return deliver(order, "order_confirmation", order.contact.email, () => orderConfirmation(order, settings.store, getEnv().APP_URL));
}

/** Account emails (verify your email, reset your password). Not tied to an order. */
export async function sendAccountEmail(type: NotificationType, to: string, build: () => { subject: string; html: string; text: string }): Promise<boolean> {
  return deliver(null, type, to, build);
}

/** Booking emails. `kind` picks the wording; a failed email never affects the booking. */
export async function notifyBooking(kind: "confirmed" | "pending" | "cancelled" | "reminder", b: IBooking, opts: { manageToken?: string; alertShop?: boolean } = {}): Promise<boolean> {
  const settings = await getSettings();
  const shop = settings.store;
  const tz = settings.booking.timezone;
  const appUrl = getEnv().APP_URL;
  const link = `${appUrl}/booking/manage?number=${encodeURIComponent(b.number)}${opts.manageToken ? `&token=${encodeURIComponent(opts.manageToken)}` : ""}`;
  const mail = { number: b.number, serviceName: pick(b.serviceName, b.language), start: b.start, customerName: b.customer.name, customerEmail: b.customer.email, customerPhone: b.customer.phone, notes: b.notes, status: (kind === "cancelled" ? "cancelled" : b.status === "pending" ? "pending" : "confirmed") as "pending" | "confirmed" | "cancelled" };
  const type = kind === "cancelled" ? "booking_cancelled" : kind === "reminder" ? "booking_reminder" : "booking_confirmation";
  const ok = await deliver(null, type, b.customer.email, () => customerBookingMessage(kind, mail, shop, b.language, tz, link, settings.booking.cancelHoursBefore));
  if (kind === "confirmed" || kind === "reminder") await sendBookingTexts(b, kind === "confirmed" ? "booking_confirmed" : "booking_reminder", shop.name, tz);
  if (opts.alertShop && shop.notificationEmail) {
    await deliver(null, "staff_new_booking", shop.notificationEmail, () => staffBookingMessage({ ...mail, serviceName: b.serviceName.en }, shop, tz));
  }
  return ok;
}

/** Tells the shop about a message from the contact form. */
export async function notifyContact(m: { name: string; email: string; phone?: string; subject?: string; message: string }): Promise<void> {
  const shop = (await getSettings()).store;
  if (!shop.notificationEmail) return;
  await deliver(null, "contact_message", shop.notificationEmail, () => contactMessage(shop, m));
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** Text updates (SMS / WhatsApp) to a customer who agreed to them. Never throws; every attempt is logged in Notification. */
async function sendTexts(notify: { sms?: boolean; whatsapp?: boolean } | undefined, phone: string | undefined, event: MessageEvent, lang: "en" | "es", data: MessageData): Promise<void> {
  const to = phone ? normalizePhone(phone) : null;
  if (!notify || !to) return;
  const settings = await getSettings();
  const channels: Channel[] = [];
  if (notify.sms && settings.messaging.smsEnabled) channels.push("sms");
  if (notify.whatsapp && settings.messaging.whatsappEnabled) channels.push("whatsapp");
  for (const channel of channels) {
    const r = await sendMessage(channel, to, event, lang, data).catch((e) => ({ ok: false as const, error: String(e), skipped: false }));
    try {
      await connectDb();
      await Notification.create({ type: event, channel, to, status: r.ok ? "sent" : r.skipped ? "skipped" : "failed", error: r.ok ? undefined : r.error, providerId: r.ok ? r.id : undefined });
    } catch (err) {
      console.error("Could not record message:", err);
    }
    if (!r.ok && !r.skipped) console.error(`${channel} ${event} failed: ${r.error}`);
  }
}

export const sendOrderTexts = (o: IOrder, event: "order_confirmed" | "order_shipped", shopName: string, appUrl: string) =>
  sendTexts(o.notify, o.contact.phone, event, o.language, {
    shop: shopName,
    number: o.number,
    total: money(o.totals.totalCents),
    link: `${appUrl}/order/track?number=${encodeURIComponent(o.number)}`,
    carrier: o.tracking?.carrier,
    tracking: o.tracking?.number,
  });

export const sendBookingTexts = (b: IBooking, event: "booking_confirmed" | "booking_reminder", shopName: string, tz: string) =>
  sendTexts(b.notify, b.customer.phone, event, b.language, { shop: shopName, number: b.number, service: pick(b.serviceName, b.language), when: formatLocal(b.start, tz, b.language) });

/** Zelle order saved: tell the customer how to pay and tell the shop to watch for the money. */
export async function notifyZelleOrder(order: IOrder): Promise<void> {
  const settings = await getSettings();
  const shop = settings.store;
  const appUrl = getEnv().APP_URL;
  const zelle = settings.payments.zelle;
  await deliver(order, "order_awaiting_zelle", order.contact.email, () => orderAwaitingZelle(order, shop, zelle, appUrl, zelle.holdHours));
  for (const to of alertEmails(shop)) await deliver(order, "staff_zelle_order", to, () => staffZelleOrder(order, shop, appUrl));
}

/** Everyone at the shop who should get alerts: the main notification email plus the extra ones, without repeats. */
export function alertEmails(shop: { notificationEmail: string; alertEmails: string[] }): string[] {
  return [...new Set([shop.notificationEmail, ...shop.alertEmails].map((e) => e.trim()).filter(Boolean))];
}

/** Tells the shop an item is running low or sold out, by email and (if texts are on) by text. Does nothing when nobody is set up. */
export async function notifyStockAlert(alert: StockAlert): Promise<void> {
  const settings = await getSettings();
  const shop = settings.store;
  const appUrl = getEnv().APP_URL;
  for (const to of alertEmails(shop)) await deliver(null, "staff_stock_alert", to, () => stockAlertMessage(alert, shop, appUrl));
  if (settings.messaging.smsEnabled) {
    const label = alert.code ? `${alert.name} (${alert.code})` : alert.name;
    const text = `${shop.name}: ${alert.level === "out" ? "SOLD OUT" : `Running low (about ${alert.left} ${alert.unit} left)`}: ${label}`;
    for (const raw of shop.alertPhones) {
      const to = normalizePhone(raw);
      if (to) await sendStaffSms(to, text).catch((e) => console.error("Stock alert text failed:", e));
    }
  }
}

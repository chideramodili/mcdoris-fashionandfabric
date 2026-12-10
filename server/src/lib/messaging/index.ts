import { getEnv } from "../env";
import type { Lang } from "../catalogue";
import { smsText, whatsappVariables, type MessageData, type MessageEvent } from "./templates";

export type Channel = "sms" | "whatsapp";
export type MessageResult = { ok: true; id?: string } | { ok: false; error: string; skipped?: boolean };

const API = "https://api.twilio.com/2010-04-01/Accounts";
const CONTENT_SID_KEYS: Record<MessageEvent, "TWILIO_WA_TEMPLATE_ORDER_CONFIRMED" | "TWILIO_WA_TEMPLATE_ORDER_SHIPPED" | "TWILIO_WA_TEMPLATE_BOOKING_CONFIRMED" | "TWILIO_WA_TEMPLATE_BOOKING_REMINDER"> = {
  order_confirmed: "TWILIO_WA_TEMPLATE_ORDER_CONFIRMED",
  order_shipped: "TWILIO_WA_TEMPLATE_ORDER_SHIPPED",
  booking_confirmed: "TWILIO_WA_TEMPLATE_BOOKING_CONFIRMED",
  booking_reminder: "TWILIO_WA_TEMPLATE_BOOKING_REMINDER",
};

/**
 * Sends one SMS or WhatsApp message. Never throws. `to` must already be an international number (+1...).
 * WhatsApp needs a template per event: without its template id the message is skipped (not sent as free text).
 */
export async function sendMessage(channel: Channel, to: string, event: MessageEvent, lang: Lang, data: MessageData): Promise<MessageResult> {
  const env = getEnv();
  if (env.MESSAGING_PROVIDER === "console") {
    console.log(`[${channel}:console] to=***${to.slice(-4)} event=${event} ${channel === "sms" ? smsText(event, lang, data) : JSON.stringify(whatsappVariables(event, data))}`);
    return { ok: true, id: "console" };
  }
  try {
    const body = new URLSearchParams();
    if (channel === "sms") {
      if (env.TWILIO_MESSAGING_SERVICE_SID) body.set("MessagingServiceSid", env.TWILIO_MESSAGING_SERVICE_SID);
      else if (env.TWILIO_SMS_FROM) body.set("From", env.TWILIO_SMS_FROM);
      else return { ok: false, error: "SMS sender is not configured", skipped: true };
      body.set("To", to);
      body.set("Body", smsText(event, lang, data));
    } else {
      const sid = env[CONTENT_SID_KEYS[event]];
      if (!env.TWILIO_WHATSAPP_FROM || !sid) return { ok: false, error: "WhatsApp is not configured for this message", skipped: true };
      body.set("From", `whatsapp:${env.TWILIO_WHATSAPP_FROM}`);
      body.set("To", `whatsapp:${to}`);
      body.set("ContentSid", sid);
      body.set("ContentVariables", JSON.stringify(whatsappVariables(event, data)));
    }
    const res = await fetch(`${API}/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: "POST",
      headers: { authorization: `Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10000),
    });
    const j = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
    if (!res.ok) return { ok: false, error: `Twilio ${res.status}${j.code ? ` (${j.code})` : ""}: ${j.message ?? "error"}`.slice(0, 300) };
    return { ok: true, id: j.sid };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message.slice(0, 300) : "Send failed" };
  }
}

/** A plain text message to someone at the shop (stock alerts). Never throws; returns whether it was accepted. */
export async function sendStaffSms(to: string, text: string): Promise<MessageResult> {
  const env = getEnv();
  const body = text.replace(/[\r\n\t]+/g, " ").slice(0, 300);
  if (env.MESSAGING_PROVIDER === "console") {
    console.log(`[sms:console] to=***${to.slice(-4)} staff: ${body}`);
    return { ok: true, id: "console" };
  }
  try {
    const form = new URLSearchParams();
    if (env.TWILIO_MESSAGING_SERVICE_SID) form.set("MessagingServiceSid", env.TWILIO_MESSAGING_SERVICE_SID);
    else if (env.TWILIO_SMS_FROM) form.set("From", env.TWILIO_SMS_FROM);
    else return { ok: false, error: "SMS sender is not configured", skipped: true };
    form.set("To", to);
    form.set("Body", body);
    const res = await fetch(`${API}/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: "POST",
      headers: { authorization: `Basic ${Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    const j = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
    if (!res.ok) return { ok: false, error: `Twilio ${res.status}${j.code ? ` (${j.code})` : ""}: ${j.message ?? "error"}`.slice(0, 300) };
    return { ok: true, id: j.sid };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message.slice(0, 300) : "Send failed" };
  }
}

import { getEnv } from "../env";

export type EmailMessage = { to: string; subject: string; html: string; text: string; headers?: Record<string, string> };
export type SendResult = { ok: true; id?: string } | { ok: false; error: string };

/** Sends one email through the configured provider. Never throws: the caller records the result. */
export async function sendEmail(msg: EmailMessage): Promise<SendResult> {
  const env = getEnv();
  if (env.EMAIL_PROVIDER === "console") {
    console.log(`[email:console] to=${msg.to} subject="${msg.subject}"\n${msg.text}\n---`); // plain-text body so links and tokens can be copied while testing
    return { ok: true, id: "console" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, ...(msg.headers ? { headers: msg.headers } : {}) }),
      signal: AbortSignal.timeout(10000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${data.message ?? "error"}`.slice(0, 300) };
    return { ok: true, id: data.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message.slice(0, 300) : "Send failed" };
  }
}

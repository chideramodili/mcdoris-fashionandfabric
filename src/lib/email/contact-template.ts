import { esc, layout, type Shop } from "./templates";

export function contactMessage(shop: Shop, m: { name: string; email: string; phone?: string; subject?: string; message: string }) {
  const row = (k: string, v: string) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${esc(k)}</td><td style="padding:4px 0">${esc(v)}</td></tr>`;
  const body = `<table role="presentation" style="font-size:14px">${row("Name", m.name)}${row("Email", m.email)}${m.phone ? row("Phone", m.phone) : ""}</table><p style="font-size:14px;white-space:pre-wrap;border-left:3px solid #ddd;padding-left:12px">${esc(m.message)}</p><p style="font-size:12px;color:#666">Reply to the customer at ${esc(m.email)}. This is also saved in Admin → Messages.</p>`;
  return {
    subject: `Website message${m.subject ? `: ${m.subject.replace(/[\r\n]+/g, " ").slice(0, 100)}` : ` from ${m.name.replace(/[\r\n]+/g, " ").slice(0, 60)}`}`,
    html: layout(shop, "New website message", body, ""),
    text: `From ${m.name} <${m.email}> ${m.phone ?? ""}\n\n${m.message}`,
  };
}

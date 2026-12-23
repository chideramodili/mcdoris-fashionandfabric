import { PREVIEW, call } from "./admin";
import { api } from "./backend";
import type { Appointment } from "./appointment";

type Item = { id: string; data: { enabled: boolean; title: string; text?: string; buttonLabel: string; whatsapp: string; message?: string } };

export async function adminGetAppointment(): Promise<Appointment | null> {
  if (PREVIEW) return null;
  try {
    const res = await api<{ items: Item[] }>("/admin/content/appointment");
    const d = res.items[0]?.data;
    if (!d) return null;
    return { enabled: d.enabled, title: d.title, text: d.text ?? "", buttonLabel: d.buttonLabel, whatsapp: d.whatsapp, message: d.message ?? "" };
  } catch {
    return null;
  }
}

export async function adminSaveAppointment(a: Appointment): Promise<void> {
  if (PREVIEW) return;
  await call(async () => {
    const data = {
      enabled: a.enabled,
      title: a.title.trim(),
      text: a.text.trim() || undefined,
      buttonLabel: a.buttonLabel.trim(),
      whatsapp: a.whatsapp.replace(/\D/g, ""),
      message: a.message.trim() || undefined,
    };
    const res = await api<{ items: Item[] }>("/admin/content/appointment");
    if (res.items[0]) await api(`/admin/content/appointment/${res.items[0].id}`, { method: "PATCH", body: { data } });
    else await api("/admin/content/appointment", { method: "POST", body: { data, active: true } });
  });
}

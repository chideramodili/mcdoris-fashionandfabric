import { PREVIEW, call } from "./admin";
import { api } from "./backend";

// The shop's contact details and where its alerts go.
export type StoreContact = {
  email: string; // shown to customers
  phones: string[]; // shown to customers
  whatsapp: string; // international format, e.g. +12409409615
  notificationEmail: string; // customer messages and alerts are emailed here
  alertEmails: string[]; // extra people who get the alerts
};

type Store = StoreContact & Record<string, unknown>;

export async function adminGetStoreContact(): Promise<StoreContact> {
  if (PREVIEW) return { email: "", phones: [], whatsapp: "", notificationEmail: "", alertEmails: [] };
  return call(async () => {
    const s = (await api<{ store: Store }>("/admin/settings")).store;
    return { email: s.email, phones: s.phones, whatsapp: s.whatsapp, notificationEmail: s.notificationEmail, alertEmails: s.alertEmails ?? [] };
  });
}

// Only these fields change; the rest of the store settings are kept as they are.
export async function adminSaveStoreContact(c: StoreContact): Promise<void> {
  if (PREVIEW) return;
  await call(async () => {
    const current = (await api<{ store: Store }>("/admin/settings")).store;
    const store = {
      ...current,
      email: c.email.trim(),
      phones: c.phones.map((p) => p.trim()).filter(Boolean),
      whatsapp: c.whatsapp.trim(),
      notificationEmail: c.notificationEmail.trim(),
      alertEmails: c.alertEmails.map((e) => e.trim()).filter(Boolean),
    };
    await api("/admin/settings", { method: "PATCH", body: { store } });
  });
}

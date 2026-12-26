import { PREVIEW, call } from "./admin";
import { api } from "./backend";

export type AdminMessage = {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  handled: boolean;
  createdAt: string;
};

const sample: AdminMessage[] = [
  { id: "m1", name: "Sample Customer", email: "sample@example.com", phone: "", subject: "Question", message: "This is a sample message.", handled: false, createdAt: "2026-12-20T10:00:00.000Z" },
];

type Raw = { id: string; name: string; email: string; phone: string | null; subject: string | null; message: string; handled: boolean; createdAt: string };

// Newest first. Pass "open" to see only the ones not yet marked as done.
export async function adminGetMessages(show: "all" | "open" = "all"): Promise<{ messages: AdminMessage[]; open: number }> {
  if (PREVIEW) return { messages: sample, open: sample.filter((m) => !m.handled).length };
  return call(async () => {
    const res = await api<{ messages: Raw[]; unhandled: number }>("/admin/messages", { query: show === "open" ? { handled: "false" } : {} });
    return {
      open: res.unhandled,
      messages: res.messages.map((m) => ({ id: m.id, name: m.name, email: m.email, phone: m.phone ?? "", subject: m.subject ?? "", message: m.message, handled: m.handled, createdAt: m.createdAt })),
    };
  });
}

export async function adminSetMessageDone(id: string, done: boolean): Promise<void> {
  if (PREVIEW) return;
  await call(() => api(`/admin/messages/${encodeURIComponent(id)}`, { method: "PATCH", body: { handled: done } }));
}

import { api } from "./backend";

export async function sendContactMessage(data: { name: string; email: string; message: string }): Promise<void> {
  await api("/contact", { method: "POST", body: { ...data, website: "" } });
}

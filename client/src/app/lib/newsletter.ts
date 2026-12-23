import { api } from "./backend";

// The backend sends a confirmation email; the person is subscribed once they click the link in it.
export async function subscribe(email: string): Promise<void> {
  await api("/newsletter/subscribe", { method: "POST", body: { email, language: "en", source: "website", website: "" } });
}

import { api } from "./backend";

export type Appointment = {
  enabled: boolean;
  title: string;
  text: string;
  buttonLabel: string;
  whatsapp: string; // digits only, with country code
  message: string; // the first message, already typed for the customer
};

// Temporary sample, used only while there is no backend.
const fakeAppointment: Appointment = {
  enabled: true,
  title: "Book an Appointment",
  text: "Want a fitting or a custom outfit? Chat with us on WhatsApp.",
  buttonLabel: "Chat on WhatsApp",
  whatsapp: "2340000000000",
  message: "Hello, I would like to book an appointment.",
};

export async function getAppointment(): Promise<Appointment | null> {
  if (!process.env.API_URL) return fakeAppointment;
  try {
    const res = await api<{ items: { enabled: boolean; title: string; text: string | null; buttonLabel: string; whatsapp: string; message: string | null }[] }>(
      "/content/appointment",
      { revalidate: 60 },
    );
    const a = res.items[0];
    if (!a || !a.enabled) return null;
    return { enabled: true, title: a.title, text: a.text ?? "", buttonLabel: a.buttonLabel, whatsapp: a.whatsapp, message: a.message ?? "" };
  } catch {
    return null;
  }
}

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
  const api = process.env.API_URL;
  if (!api) return fakeAppointment;

  try {
    const res = await fetch(`${api}/appointment`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    const data = await res.json();
    return data.enabled ? data : null;
  } catch {
    return null;
  }
}
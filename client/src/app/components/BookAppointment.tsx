import { getAppointment } from "../lib/appointment";

export default async function BookAppointment() {
  const appointment = await getAppointment();
  if (!appointment || !appointment.enabled) return null;

  const number = appointment.whatsapp.replace(/\D/g, "");
  if (!number) return null;

  const link = `https://wa.me/${number}${
    appointment.message
      ? `?text=${encodeURIComponent(appointment.message)}`
      : ""
  }`;

  return (
    <section className="bg-gray-50 px-6 py-12 md:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-3xl md:text-4xl">{appointment.title}</h2>
        <p className="mt-4 text-muted">{appointment.text}</p>
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-block bg-lemon px-10 py-3 font-semibold"
        >
          {appointment.buttonLabel}
        </a>
      </div>
    </section>
  );
}
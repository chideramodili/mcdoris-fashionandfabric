import { PREVIEW, request, jsonOptions } from "./admin";
import type { Appointment } from "./appointment";

export async function adminGetAppointment(): Promise<Appointment | null> {
  if (PREVIEW) return null;
  try {
    return await request("/appointment");
  } catch {
    return null;
  }
}

export async function adminSaveAppointment(
  appointment: Appointment
): Promise<void> {
  if (PREVIEW) return;
  await request("/admin/appointment", jsonOptions("PUT", appointment));
}
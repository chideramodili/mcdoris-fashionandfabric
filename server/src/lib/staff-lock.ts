import { ApiError } from "./errors";
import { getEnv } from "./env";

/** Call at the top of every route that adds, edits or resets another staff account. Refused unless STAFF_MANAGEMENT=on. */
export function requireStaffManagement(): void {
  if (getEnv().STAFF_MANAGEMENT !== "on") {
    throw new ApiError(403, "STAFF_MANAGEMENT_DISABLED", "This site has a single admin account. Adding or changing other staff accounts is switched off.");
  }
}

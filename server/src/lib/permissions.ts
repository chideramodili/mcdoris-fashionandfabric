import type { Role } from "../models/User";

/**
 * Who may do what. One place, checked by the backend on every admin call.
 * Fixed matrix for launch; more capabilities are added here as each area is built.
 */
export const CAPABILITIES = {
  "staff.view": ["owner", "manager"],
  "staff.manage": ["owner"],
  "catalogue.read": ["owner", "manager", "staff", "support"],
  "catalogue.write": ["owner", "manager", "staff"],
  "orders.read": ["owner", "manager", "staff", "support"],
  "orders.write": ["owner", "manager", "staff"],
  "orders.refund": ["owner", "manager"],
  "settings.read": ["owner", "manager"],
  "settings.write": ["owner", "manager"],
  "coupons.read": ["owner", "manager"],
  "coupons.write": ["owner", "manager"],
  "loyalty.adjust": ["owner", "manager"],
  "bookings.read": ["owner", "manager", "staff", "support"],
  "bookings.write": ["owner", "manager", "staff"],
  "services.write": ["owner", "manager"],
  "content.read": ["owner", "manager", "staff", "support"],
  "content.write": ["owner", "manager", "staff"],
  "reviews.moderate": ["owner", "manager", "staff"],
  "messages.read": ["owner", "manager", "staff", "support"],
  "messages.write": ["owner", "manager", "staff", "support"],
  "newsletter.read": ["owner", "manager"],
  "newsletter.write": ["owner", "manager"],
  "translate.use": ["owner", "manager", "staff"],
  "dashboard.view": ["owner", "manager", "staff", "support"],
  "reports.view": ["owner", "manager"],
  "audit.view": ["owner", "manager"],
  "clover.read": ["owner", "manager"],
  "clover.write": ["owner", "manager"],
  "clover.connect": ["owner"],
} as const satisfies Record<string, readonly Role[]>;

export type Capability = keyof typeof CAPABILITIES;

export function can(role: Role, cap: Capability): boolean {
  return (CAPABILITIES[cap] as readonly Role[]).includes(role);
}

export function rolesFor(cap: Capability): readonly Role[] {
  return CAPABILITIES[cap];
}

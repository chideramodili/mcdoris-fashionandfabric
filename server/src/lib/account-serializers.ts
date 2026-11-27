import type { IAddressBookEntry } from "../models/Address";

type Addr = Pick<IAddressBookEntry, "_id" | "label" | "name" | "phone" | "line1" | "line2" | "city" | "state" | "postalCode" | "country" | "isDefault">;

export function addressJson(a: Addr) {
  return {
    id: String(a._id),
    label: a.label ?? null,
    name: a.name,
    phone: a.phone ?? null,
    line1: a.line1,
    line2: a.line2 ?? null,
    city: a.city,
    state: a.state,
    postalCode: a.postalCode,
    country: a.country,
    isDefault: a.isDefault,
  };
}

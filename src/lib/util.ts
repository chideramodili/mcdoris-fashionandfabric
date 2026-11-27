/** Removes null values (the API uses null to mean "none"); on create, missing fields take their defaults. */
export function dropNulls<T extends Record<string, unknown>>(obj: T): { [K in keyof T]?: Exclude<T[K], null> } {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null)) as { [K in keyof T]?: Exclude<T[K], null> };
}

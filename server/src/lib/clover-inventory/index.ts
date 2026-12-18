import { getEnv } from "../env";
import { getConnection } from "./auth";
import { mockClient } from "./mock";
import { cloverClient } from "./real";
import type { InventoryClient } from "./types";

let override: InventoryClient | null | undefined;
/** Tests plug in a fake here. Pass undefined to go back to the configured one. */
export function setInventoryClient(c: InventoryClient | null | undefined): void {
  override = c;
}

export function inventoryProvider(): "none" | "mock" | "clover" {
  return override ? "mock" : getEnv().CLOVER_INVENTORY_PROVIDER;
}

export function getInventoryClient(): InventoryClient | null {
  if (override !== undefined) return override;
  const p = getEnv().CLOVER_INVENTORY_PROVIDER;
  return p === "clover" ? cloverClient : p === "mock" ? mockClient : null;
}

/** True when stock changes made on the website should also be sent to Clover (a provider is set and the owner switched the sync on). */
export async function syncIsOn(): Promise<boolean> {
  if (!getInventoryClient()) return false;
  return !!(await getConnection()).enabled;
}

export { CloverNotConnectedError } from "./types";
export type { CloverItem, InventoryClient } from "./types";

import { afterEach, describe, expect, it, vi } from "vitest";

const BASE = { MONGODB_URI: "mongodb://127.0.0.1/test", SESSION_SECRET: "x".repeat(40), APP_URL: "https://example.com" };
const saved = { ...process.env };
async function load(env: Record<string, string>) {
  vi.resetModules();
  delete process.env.STAFF_MANAGEMENT;
  Object.assign(process.env, BASE, env);
  return import("../src/lib/staff-lock");
}
afterEach(() => {
  process.env = { ...saved };
});

describe("single-admin lock", () => {
  it("refuses adding or changing staff by default", async () => {
    const m = await load({});
    expect(() => m.requireStaffManagement()).toThrowError(expect.objectContaining({ status: 403, code: "STAFF_MANAGEMENT_DISABLED" }));
  });
  it("allows it only when STAFF_MANAGEMENT=on", async () => {
    const m = await load({ STAFF_MANAGEMENT: "on" });
    expect(() => m.requireStaffManagement()).not.toThrow();
  });
});

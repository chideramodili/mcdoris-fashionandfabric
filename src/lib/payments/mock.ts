import { randomBytes } from "node:crypto";
import { getEnv } from "../env";
import type { PaymentOrder, PaymentSession } from "./types";

/** Fake payments for local testing only (refused in production by env validation). Pay with POST /api/v1/webhooks/mock. */
export async function createMockCheckout(o: PaymentOrder): Promise<PaymentSession> {
  return {
    sessionId: `mock_${randomBytes(12).toString("hex")}`,
    redirectUrl: `${getEnv().APP_URL}/order/confirmation?mock=1&order=${encodeURIComponent(o.number)}`,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  };
}

import { getEnv } from "../env";
import { createCheckout } from "./clover";
import { createMockCheckout } from "./mock";
import type { PaymentOrder, PaymentSession } from "./types";

export type { PaymentOrder, PaymentSession } from "./types";

export const providerName = (): "clover" | "mock" => getEnv().PAYMENT_PROVIDER;

export function createPaymentSession(order: PaymentOrder): Promise<PaymentSession> {
  return providerName() === "clover" ? createCheckout(order) : createMockCheckout(order);
}

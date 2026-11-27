/** What a payment provider needs to know about an order. All money is integer cents, USD. */
export type PaymentOrder = {
  number: string;
  email: string;
  name?: string;
  phone?: string;
  items: { name: string; variantLabel?: string; quantity: number; unitPriceCents: number; lineTotalCents: number; soldBy?: string }[];
  shippingLabel: string;
  shippingCents: number;
  taxLabel: string;
  taxCents: number;
  discountCents: number;
  totalCents: number;
};

export type PaymentSession = { sessionId: string; redirectUrl: string; expiresAt?: Date };

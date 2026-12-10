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
  shipTo?: { name: string; line1: string; line2?: string; city: string; state: string; postalCode: string; country: string }; // sent to PayPal so the sale is covered by their seller protection
};

export type PaymentSession = { sessionId: string; redirectUrl: string; expiresAt?: Date };

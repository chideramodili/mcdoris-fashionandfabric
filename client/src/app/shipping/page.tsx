import LegalPage from "../components/LegalPage";
import {
  CURRENCY,
  DELIVERY_DAYS,
  FREE_SHIPPING_FROM,
  SHIPPING_FLAT,
} from "../lib/settings";

export const metadata = { title: "Shipping" };

export default function ShippingPage() {
  return (
    <LegalPage title="Shipping">
      <h2 className="text-2xl">Delivery time</h2>
      <p>
        Orders are delivered within {DELIVERY_DAYS.min} to {DELIVERY_DAYS.max}{" "}
        days after payment is confirmed.
      </p>

      <h2 className="text-2xl">Shipping cost</h2>
      <p>
        Orders of {CURRENCY}
        {FREE_SHIPPING_FROM} or more ship free. Smaller orders pay a flat fee
        of {CURRENCY}
        {SHIPPING_FLAT}.
      </p>

      <h2 className="text-2xl">Where we deliver</h2>
      <p>
        We deliver to the countries you can choose at checkout. Placeholder
        text.
      </p>
    </LegalPage>
  );
}
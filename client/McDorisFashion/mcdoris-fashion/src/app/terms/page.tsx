import LegalPage from "../components/LegalPage";
import { STORE_NAME } from "../lib/settings";

export const metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms & Conditions">
      <h2 className="text-2xl">Using this site</h2>
      <p>
        By using the {STORE_NAME} website and placing an order, you agree to
        these terms. Placeholder text.
      </p>

      <h2 className="text-2xl">Orders and prices</h2>
      <p>
        Prices and availability can change. An order is confirmed only after
        payment is received. Placeholder text.
      </p>

      <h2 className="text-2xl">Returns</h2>
      <p>See our Returns page for how returns and refunds work.</p>
    </LegalPage>
  );
}
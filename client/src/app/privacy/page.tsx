import LegalPage from "../components/LegalPage";
import { STORE_NAME } from "../lib/settings";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <h2 className="text-2xl">What we collect</h2>
      <p>
        {STORE_NAME} collects the details you give us when you order or create
        an account, such as your name, email, phone number and delivery
        address. Placeholder text.
      </p>

      <h2 className="text-2xl">How we use it</h2>
      <p>
        We use your details to process orders, deliver them and contact you
        about them. Placeholder text.
      </p>

      <h2 className="text-2xl">Payments</h2>
      <p>
        Payments are handled by our payment provider. We never see or store
        your card details.
      </p>

      <h2 className="text-2xl">Contact us</h2>
      <p>Questions about your data? Use the Contact page.</p>
    </LegalPage>
  );
}
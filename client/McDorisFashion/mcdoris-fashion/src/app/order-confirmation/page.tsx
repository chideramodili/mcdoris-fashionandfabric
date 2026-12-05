import Button from "../components/Button";

export default function OrderConfirmationPage() {
  return (
    <main className="mx-auto max-w-7xl px-6">
      <h1 className="text-3xl font-bold">Thank you for your order</h1>
      <p className="mt-4">We have received your order.</p>
      <div className="mt-6">
        <Button href="/shop">Continue Shopping</Button>
      </div>
    </main>
  );
}
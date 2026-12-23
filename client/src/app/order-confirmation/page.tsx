import Link from "next/link";
import { getOrder } from "../lib/orders";

export const metadata = { title: "Order confirmation", robots: { index: false } };
export default async function OrderConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order: orderId } = await searchParams;
  const order = orderId ? await getOrder(orderId) : null;

  let icon = "✕";
  let iconColour = "bg-gray-400";
  let heading = "Order not found";
  let text = "We could not find this order. Please check your link.";
  let button = { label: "Back to shop", href: "/shop" };

  if (order?.status === "paid") {
    icon = "✓";
    iconColour = "bg-green-500";
    heading = "Thank you for your order!";
    text = "Your payment was received. We will send you an update soon.";
    button = { label: "Continue shopping", href: "/shop" };
  } else if (order?.status === "pending") {
    icon = "…";
    iconColour = "bg-brand";
    heading = "Payment pending";
    text = "We are still waiting for your payment to be confirmed. This page will be correct once it is.";
  } else if (order?.status === "failed") {
    icon = "✕";
    iconColour = "bg-red-500";
    heading = "Payment failed";
    text = "Your payment did not go through. No money was taken. Please try again.";
    button = { label: "Try again", href: "/checkout" };
  }

  return (
    <main className="mx-auto max-w-xl px-6 pb-20 pt-6 text-center">
      <div
        className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full text-4xl text-white ${iconColour}`}
      >
        {icon}
      </div>

      <h1 className="mt-6 text-3xl">{heading}</h1>
      <p className="mt-3 text-muted">{text}</p>

      {order && (
        <p className="mt-6 text-sm">
          Order number: <strong>{order.id}</strong>
        </p>
      )}

      <Link
        href={button.href}
        className="mt-8 inline-block bg-lemon px-10 py-3 font-semibold"
      >
        {button.label}
      </Link>
    </main>
  );
}
import Button from "../components/Button";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-6">
      <h1 className="text-3xl font-bold">About Us</h1>

      <p className="mt-4">
        McDoris Fashion &amp; Fabrics sells fashion and fabrics made for you.
      </p>
      <p className="mt-4">
        Replace this text with the store&apos;s real story, supplied by the client.
      </p>

      <div className="mt-8">
        <Button href="/shop">Start Shopping</Button>
      </div>
    </main>
  );
}
import Button from "./components/Button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-6 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-4">The page you are looking for does not exist.</p>
      <div className="mt-8">
        <Button href="/shop">Back to Shop</Button>
      </div>
    </main>
  );
}
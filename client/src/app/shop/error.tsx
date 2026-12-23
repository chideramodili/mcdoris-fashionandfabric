"use client";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-7xl px-6">
      <p>Something went wrong while loading products.</p>
      <button onClick={reset} className="mt-4 bg-black px-6 py-3 text-white">
        Try again
      </button>
    </main>
  );
}
"use client";

import { useEffect, useState } from "react";

function two(n: number) {
  return String(n).padStart(2, "0");
}

export default function SaleTimer({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) return null;

  const left = new Date(endsAt).getTime() - now;
  if (left <= 0) return null;

  const days = Math.floor(left / 86400000);
  const hours = Math.floor((left / 3600000) % 24);
  const minutes = Math.floor((left / 60000) % 60);
  const seconds = Math.floor((left / 1000) % 60);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-500">
      <span className="font-heading">Hurry up! Sale ends in:</span>
      <span className="font-semibold tabular-nums">
        {two(days)} : {two(hours)} : {two(minutes)} : {two(seconds)}
      </span>
    </div>
  );
}
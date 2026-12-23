"use client";

import { useEffect, useState } from "react";

function two(n: number) {
  return String(n).padStart(2, "0");
}

export default function Countdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) return null;

  const left = Math.max(0, new Date(endsAt).getTime() - now);

  const parts = [
    { label: "Days", value: Math.floor(left / 86400000) },
    { label: "Hr", value: Math.floor((left / 3600000) % 24) },
    { label: "Mins", value: Math.floor((left / 60000) % 60) },
    { label: "Sec", value: Math.floor((left / 1000) % 60) },
  ];

  return (
    <div className="mt-4 flex gap-3 md:gap-4">
      {parts.map((part) => (
        <div key={part.label} className="text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-line bg-white font-mono text-2xl tabular-nums shadow-sm md:h-16 md:w-16 md:text-3xl">
            {two(part.value)}
          </div>
          <div className="mt-2 text-sm text-muted md:text-base">
            {part.label}
          </div>
        </div>
      ))}
    </div>
  );
}
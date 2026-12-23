import Link from "next/link";
import { ReactNode } from "react";

export default function Button({
  children,
  href,
}: {
  children: ReactNode;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="inline-block rounded-[10px] bg-lemon px-10 py-3 font-semibold tracking-wide text-white shadow-[0_20px_35px_rgba(0,0,0,0.15)]"
    >
      {children}
    </Link>
  );
}
import Link from "next/link";
import { ReactNode } from "react";

type ButtonProps = {
  children: ReactNode;
  href: string;
};

export default function Button({ children, href }: ButtonProps) {
  return (
    <Link
      href={href}
      className="inline-block bg-black px-8 py-4 text-white hover:bg-gray-800"
    >
      {children}
    </Link>
  );
}
import Link from "next/link";

export default function LegalLinks() {
  return (
    <nav
      aria-label="Legal"
      className="flex flex-wrap justify-center gap-x-6 gap-y-2 border-t border-line px-6 py-4 text-xs text-muted"
    >
      <Link href="/shipping" className="hover:underline">
        Shipping
      </Link>
      <Link href="/privacy" className="hover:underline">
        Privacy Policy
      </Link>
      <Link href="/terms" className="hover:underline">
        Terms &amp; Conditions
      </Link>
    </nav>
  );
}
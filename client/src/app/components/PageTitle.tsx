import Link from "next/link";

export default function PageTitle({ title }: { title: string }) {
  return (
    <div className="px-6 pb-8 text-center">
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">
        <Link href="/">Home</Link> › {title}
      </p>
    </div>
  );
}
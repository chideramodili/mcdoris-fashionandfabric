import PageTitle from "./PageTitle";

export default function LegalPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="pb-16">
      <PageTitle title={title} />

      {/* Only you see this while developing. It never shows on the live site. */}
      {process.env.NODE_ENV !== "production" && (
        <p className="mx-auto mb-8 max-w-3xl bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
          Placeholder text. Replace it with the text the client approves.
        </p>
      )}

      <div className="mx-auto max-w-3xl space-y-4 px-6 leading-relaxed">
        {children}
      </div>
    </main>
  );
}
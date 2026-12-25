import { getPageContent } from "../lib/pageContent";

export const metadata = { title: "FAQ" };

export default async function FaqPage() {
  const { faq } = await getPageContent();

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">{faq.title}</h1>

      <div className="mt-8">
        {faq.items.length === 0 && (
          <p className="text-muted">No questions yet.</p>
        )}
        {faq.items.map((item, i) => (
          <details key={i} className="border-b border-line py-4">
            <summary className="cursor-pointer text-lg font-semibold">
              {item.question}
            </summary>
            <p className="mt-3 whitespace-pre-line leading-7 text-gray-700">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </main>
  );
}
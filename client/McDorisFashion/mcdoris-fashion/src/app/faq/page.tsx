import PageTitle from "../components/PageTitle";
export const metadata = { title: "FAQ" };
// Temporary questions. The owner will provide the real ones.
const questions = [
  {
    q: "How long does delivery take?",
    a: "Delivery usually takes between 3 and 7 days. Placeholder answer.",
  },
  {
    q: "Can I return an item?",
    a: "Yes. See our Returns page for the full details. Placeholder answer.",
  },
  {
    q: "How can I pay?",
    a: "Payment is made on a secure page by our payment provider. Placeholder answer.",
  },
];

export default function FaqPage() {
  return (
    <main className="pb-16">
      <PageTitle title="FAQ" />

      <div className="mx-auto max-w-3xl divide-y divide-line border-y border-line px-6">
        {questions.map((item) => (
          <details key={item.q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between font-heading font-bold">
              {item.q}
              <span className="text-xl transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </main>
  );
}
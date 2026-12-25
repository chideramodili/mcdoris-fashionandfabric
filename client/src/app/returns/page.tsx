import { getPageContent } from "../lib/pageContent";

export const metadata = { title: "Returns" };

export default async function ReturnsPage() {
  const { returns } = await getPageContent();

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">{returns.title}</h1>
      <p className="mt-6 whitespace-pre-line leading-7 text-gray-700">
        {returns.body}
      </p>
    </main>
  );
}
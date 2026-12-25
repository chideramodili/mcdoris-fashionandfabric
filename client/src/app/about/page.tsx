import { getPageContent } from "../lib/pageContent";

export const metadata = { title: "About" };

export default async function AboutPage() {
  const { about } = await getPageContent();

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl">{about.title}</h1>
      <p className="mt-6 whitespace-pre-line leading-7 text-gray-700">
        {about.body}
      </p>
    </main>
  );
}
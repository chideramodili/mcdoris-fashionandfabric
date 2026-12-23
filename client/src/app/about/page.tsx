import PageTitle from "../components/PageTitle";
import { STORE_NAME } from "../lib/settings";

export const metadata = { title: "About Us" };
export default function AboutPage() {
  return (
    <main className="pb-16">
      <PageTitle title="About Us" />

      <div className="mx-auto max-w-3xl space-y-5 px-6 leading-relaxed">
        <h2 className="text-2xl">Our story</h2>
        <p>
          {STORE_NAME} is a fashion and fabrics store. This text is a
          placeholder. The store owner will provide the real story.
        </p>
        <h2 className="text-2xl">What we offer</h2>
        <p>
          Quality clothing and fabrics, carefully chosen and delivered to your
          door. Placeholder text.
        </p>
      </div>
    </main>
  );
}
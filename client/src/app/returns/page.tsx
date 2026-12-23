import PageTitle from "../components/PageTitle";

export const metadata = { title: "Returns" };
export default function ReturnsPage() {
  return (
    <main className="pb-16">
      <PageTitle title="Returns" />

      <div className="mx-auto max-w-3xl space-y-5 px-6 leading-relaxed">
        <h2 className="text-2xl">Return policy</h2>
        <p>
          This is placeholder text. The store owner will provide the real
          return and refund policy before launch.
        </p>
        <h2 className="text-2xl">How to return an item</h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Contact us with your order number.</li>
          <li>Pack the item in its original condition.</li>
          <li>We will confirm and process your refund.</li>
        </ol>
      </div>
    </main>
  );
}
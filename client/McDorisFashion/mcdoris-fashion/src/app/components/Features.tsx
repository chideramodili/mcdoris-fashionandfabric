const features = [
  { title: "High Quality", text: "Crafted from top materials" },
  { title: "Warranty Protection", text: "Over 2 years" },
  { title: "Free Shipping", text: "Order over $150" },
  { title: "24 / 7 Support", text: "Dedicated support" },
];

export default function Features() {
  return (
    <section className="mt-20 bg-gray-100 py-12">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title}>
            <h3 className="font-semibold">{f.title}</h3>
            <p className="text-gray-600">{f.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
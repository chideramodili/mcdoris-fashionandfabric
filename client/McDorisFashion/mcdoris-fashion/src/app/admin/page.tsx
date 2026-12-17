import Link from "next/link";

const sections = [
  { href: "/admin/products", title: "Products", text: "Add, edit and remove products, prices, stock and pictures." },
    { href: "/admin/categories", title: "Categories", text: "Add categories and choose which show on the homepage." },
  { href: "/admin/banners", title: "Banners", text: "The big slides at the top of the homepage." },
  { href: "/admin/deal", title: "Deal of the month", text: "The deal, its end date and its products." },
  { href: "/admin/instagram", title: "Instagram", text: "Pictures in the homepage strip." },
  { href: "/admin/testimonials", title: "Testimonials", text: "Real customer reviews." },
  { href: "/admin/site-images", title: "Site images", text: "Login, signup and newsletter pictures." },
  { href: "/admin/discounts", title: "Discount codes", text: "Codes, percent off and expiry dates." },
  { href: "/admin/orders", title: "Orders", text: "See orders and their payment status." },
    { href: "/admin/appointment", title: "Appointments", text: "The homepage booking section and its WhatsApp number." },
];

export default function AdminDashboard() {
  return (
    <div>
      <h1 className="text-3xl">Dashboard</h1>
      <p className="mt-2 text-sm text-muted">What would you like to manage?</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="border border-line bg-white p-5 hover:border-black"
          >
            <p className="font-heading text-lg font-bold">{s.title}</p>
            <p className="mt-1 text-sm text-muted">{s.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
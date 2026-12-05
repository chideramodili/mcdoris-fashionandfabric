import { getProducts, getBanners } from "./lib/api";
import HeroSlider from "./components/HeroSlider";
import NewArrivals from "./components/NewArrivals";
import Features from "./components/Features";
import Testimonials from "./components/Testimonials";
import NewsletterForm from "./components/NewsletterForm";

export default async function Home() {
  const products = await getProducts();
  const banners = await getBanners();

  return (
    <main>
      <HeroSlider banners={banners} />
      <NewArrivals products={products} />
      <Features />
      <Testimonials />
      <NewsletterForm />
    </main>
  );
}
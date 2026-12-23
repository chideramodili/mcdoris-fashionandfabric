import { getProducts, getBanners } from "./lib/api";
import { getDeal, getInstagramPosts, getTestimonials } from "./lib/extras";
import HeroSlider from "./components/HeroSlider";
import DealsOfTheMonth from "./components/DealsOfTheMonth";
import NewArrivals from "./components/NewArrivals";
import Features from "./components/Features";
import InstagramStrip from "./components/InstagramStrip";
import Testimonials from "./components/Testimonials";
import BookAppointment from "./components/BookAppointment";
export default async function Home() {
  const [products, banners, deal, posts, testimonials] = await Promise.all([
    getProducts(),
    getBanners(),
    getDeal(),
    getInstagramPosts(),
    getTestimonials(),
  ]);

  return (
    <main>
      <HeroSlider banners={banners} />
      {deal && <DealsOfTheMonth deal={deal} />}
      <NewArrivals products={products} />
      <Features />
      <InstagramStrip posts={posts} />
      <Testimonials testimonials={testimonials} />
      <BookAppointment />
    </main>
  );
}
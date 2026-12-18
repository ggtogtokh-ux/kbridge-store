import HeroSection from '@/components/home/HeroSection';
import BrandTicker from '@/components/home/BrandTicker';
import LiveSection from '@/components/home/LiveSection';
import ProductGrid from '@/components/home/ProductGrid';
import HowItWorks from '@/components/home/HowItWorks';
import BrandBanner from '@/components/home/BrandBanner';
import SignupPromo from '@/components/ui/SignupPromo';

export default function HomePage() {
  return (
    <>
      <div className="container-lux pt-4"><SignupPromo /></div>
      <HeroSection />
      <BrandTicker />
      <LiveSection />
      <ProductGrid />
      <HowItWorks />
      <BrandBanner />
    </>
  );
}

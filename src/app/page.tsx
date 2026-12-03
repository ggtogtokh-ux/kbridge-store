import HeroSection from '@/components/home/HeroSection';
import BrandTicker from '@/components/home/BrandTicker';
import LiveSection from '@/components/home/LiveSection';
import ProductGrid from '@/components/home/ProductGrid';
import HowItWorks from '@/components/home/HowItWorks';
import BrandBanner from '@/components/home/BrandBanner';

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <BrandTicker />
      <LiveSection />
      <ProductGrid />
      <HowItWorks />
      <BrandBanner />
    </>
  );
}


import HeroBanner from '../components/home/HeroBanner';
import CategorySection from '../components/home/CategorySection';
import TrendingProducts from '../components/home/TrendingProducts';
import ExclusiveOffers from '../components/home/ExclusiveOffers';
import CustomerBenefits from '../components/home/CustomerBenefits';

function HomePage() {
  return (
    <>
      <HeroBanner />
      <CategorySection />
      <TrendingProducts />
      <ExclusiveOffers />
      <CustomerBenefits />
    </>
  );
}

export default HomePage;

import { useCatalog } from '../../hooks/useCatalog';

import { Zap } from 'lucide-react';
import OfferCard from './OfferCard';
import offerData from '../../data/offerData';

function ExclusiveOffers() {
  const { products } = useCatalog();
  const deals = products.filter((p) => p.originalPrice > p.price).slice(0, 3);
  if (!deals.length) return null;
  return (
    <section className="max-w-7xl mx-auto px-4 py-12 [content-visibility:auto] [contain-intrinsic-size:auto_520px]">
      {/* Section Heading */}
      <div className="mb-8">
        <div className="flex items-center gap-2 text-orange-700 mb-2">
          <Zap size={20} className="fill-orange-700" />

          <span className="text-xs font-bold tracking-widest uppercase">Price drops</span>
        </div>

        <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">Current offers</h2>

        <p className="text-slate-500 mt-2">More savings. More reasons to shop.</p>
      </div>

      {/* Promotional Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {deals.map((p, i) => (
          <OfferCard
            key={p.id}
            offer={{
              ...offerData[i],
              title: p.name,
              description: p.description,
              image: p.image,
              imageAlt: p.name,
              tag: Math.floor(100 * (1 - p.price / p.originalPrice)) + '% off',
              buttonText: 'View product',
              id: p.id,
            }}
          />
        ))}
      </div>
    </section>
  );
}

export default ExclusiveOffers;

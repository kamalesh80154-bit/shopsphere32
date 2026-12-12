import { Link } from 'react-router-dom';

import { ArrowRight } from 'lucide-react';
import optimizeImageUrl, { buildUnsplashSrcSet } from '../../utils/imageUrl';

function OfferCard({ offer }) {
  const destination = '/products/' + offer.id;

  return (
    <article
      className={`group relative overflow-hidden rounded-3xl shadow-sm hover:shadow-xl motion-safe:hover:-translate-y-1 transition-all duration-300 ${
        offer.featured ? 'md:col-span-2' : 'md:col-span-1'
      }`}
      style={{
        backgroundColor: offer.background,
        color: offer.textColor,
      }}
    >
      <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white opacity-10 pointer-events-none" />

      <div
        className={`relative grid items-center gap-6 ${
          offer.featured ? 'md:grid-cols-2 p-8 md:p-12' : 'sm:grid-cols-2 p-6 md:p-8'
        }`}
      >
        {/* Offer Information */}

        <div>
          <p
            className="text-xs font-extrabold tracking-widest mb-4"
            style={{ color: offer.accentColor }}
          >
            {offer.tag}
          </p>

          <h3
            className={`font-extrabold leading-tight mb-4 ${
              offer.featured ? 'text-4xl md:text-6xl' : 'text-2xl md:text-3xl'
            }`}
          >
            {offer.title}
          </h3>

          <p className="opacity-80 mb-6">{offer.description}</p>

          <Link
            to={destination}
            className="inline-flex items-center gap-3 bg-white px-5 py-3 rounded-xl font-bold shadow-sm hover:shadow-md transition-shadow"
            style={{ color: offer.textColor === '#FFFFFF' ? '#172554' : offer.textColor }}
          >
            {offer.buttonText}

            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Offer Image */}

        <img
          src={optimizeImageUrl(offer.image, offer.featured ? 560 : 320)}
          srcSet={buildUnsplashSrcSet(offer.image, offer.featured ? [360, 560] : [260, 360])}
          sizes={offer.featured ? '(max-width: 767px) 92vw, 560px' : '(max-width: 639px) 92vw, 280px'}
          alt={offer.imageAlt}
          loading="lazy"
          decoding="async"
          width={560}
          height={300}
          className={`w-full object-cover rounded-2xl motion-safe:group-hover:scale-105 transition-transform duration-500 ${
            offer.featured ? 'h-[240px] md:h-[300px]' : 'h-[200px]'
          }`}
        />
      </div>
    </article>
  );
}

export default OfferCard;

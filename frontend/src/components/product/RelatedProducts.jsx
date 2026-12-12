import useRemote from '../../hooks/useRemote';
import RequestState from '../common/RequestState';
import { mapProduct } from '../../hooks/useCatalog';

import { Link } from 'react-router-dom';

import { ArrowRight, Sparkles } from 'lucide-react';

import { motion, useReducedMotion } from 'motion/react';

import ProductCard from './ProductCard';

function RelatedProducts({ product }) {
  const reduceMotion = useReducedMotion();

  // Generate related product recommendations
  const state = useRemote('/products/' + product.id + '/related');
  if (!state.data) return <RequestState state={state} />;
  const relatedProducts = state.data.map((p) => mapProduct(p));

  // Hide section if no recommendations exist
  if (relatedProducts.length === 0) {
    return null;
  }

  return (
    <section className="mt-16 mb-8">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-5 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-4 py-2 rounded-full text-sm font-semibold mb-4">
            <Sparkles size={17} />
            Recommended for You
          </div>

          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900">You May Also Like</h2>

          <p className="text-slate-500 mt-3">Discover more products that might interest you.</p>
        </div>

        {/* View All Products */}
        <Link
          to="/products"
          className="group inline-flex items-center gap-2 font-semibold hover:gap-3 transition-all"
          style={{ color: '#2563EB' }}
        >
          View All Products
          <ArrowRight size={20} />
        </Link>
      </div>

      {/* Related Products Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {relatedProducts.map((item, index) => (
          <motion.div
            key={item.id}
            initial={reduceMotion ? false : { opacity: 0, y: 25 }}
            whileInView={{
              opacity: 1,
              y: 0,
            }}
            viewport={{
              once: true,
              amount: 0.15,
            }}
            transition={{
              duration: reduceMotion ? 0 : 0.4,
              delay: reduceMotion ? 0 : index * 0.1,
            }}
          >
            <ProductCard product={item} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}

export default RelatedProducts;

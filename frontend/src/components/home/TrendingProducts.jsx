import RequestState from '../common/RequestState';
import { useCatalog } from '../../hooks/useCatalog';

import { Link } from 'react-router-dom';

import { ArrowRight, TrendingUp } from 'lucide-react';

import ProductCard from '../product/ProductCard';

function TrendingProducts() {
  const { products, state } = useCatalog();
  const productData = products.filter((p) => p.isFeatured);
  if (state.data && !productData.length) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 text-orange-700 font-bold text-sm mb-3">
            <TrendingUp size={20} />
            Editor picks
          </div>

          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-2">
            Featured Products
          </h2>

          <p className="text-slate-600">Explore featured products from the catalog.</p>
        </div>

        <Link to="/products" className="group flex items-center gap-2 font-semibold">
          <span className="text-blue-700">View All Products</span>

          <ArrowRight
            size={20}
            className="text-blue-700 group-hover:translate-x-1 transition-transform"
          />
        </Link>
      </div>

      {state.error && !productData.length ? (
        <RequestState state={state} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {state.loading && !productData.length
            ? [1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm"
                >
                  <div className="aspect-square w-full bg-slate-200/70 motion-safe:animate-pulse" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-20 rounded-full bg-slate-200 motion-safe:animate-pulse" />
                    <div className="h-5 w-3/4 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
                    <div className="h-6 w-24 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
                    <div className="h-11 w-full rounded-xl bg-slate-100 motion-safe:animate-pulse" />
                  </div>
                </div>
              ))
            : productData.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}
    </section>
  );
}

export default TrendingProducts;

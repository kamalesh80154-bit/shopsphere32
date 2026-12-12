import { useCatalog } from '../../hooks/useCatalog';

import { Link } from 'react-router-dom';

import { ArrowRight } from 'lucide-react';

import CategoryCard from './CategoryCard';

function CategorySection() {
  const { categoryData, state } = useCatalog();

  return (
    <section className="max-w-7xl mx-auto px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-2">
            Shop by Category
          </h2>

          <p className="text-slate-500">Discover something for every lifestyle.</p>
        </div>

        <Link to="/products" className="group flex items-center gap-2 font-semibold">
          <span className="text-blue-700">View All</span>

          <ArrowRight
            size={20}
            className="text-blue-700 group-hover:translate-x-1 transition-transform"
          />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6 md:gap-8 min-h-[208px]">
        {state.loading && !categoryData.length
          ? [1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="flex flex-col items-center gap-4 w-full" aria-hidden="true">
                <div className="w-full max-w-[160px] aspect-square rounded-full bg-slate-200/80 motion-safe:animate-pulse" />
                <div className="h-4 w-24 rounded-full bg-slate-200/80 motion-safe:animate-pulse" />
              </div>
            ))
          : categoryData.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
      </div>
    </section>
  );
}

export default CategorySection;

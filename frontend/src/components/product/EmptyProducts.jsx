
import { Link } from 'react-router-dom';

import {
  SearchX,
  RefreshCw,
  House
} from 'lucide-react';

import {
  motion,
  useReducedMotion
} from 'motion/react';

function EmptyProducts({ onClearFilters }) {

  const reduceMotion = useReducedMotion();

  return (
    <motion.section
      initial={{
        opacity: reduceMotion ? 1 : 0,
        y: reduceMotion ? 0 : 20
      }}
      animate={{
        opacity: 1,
        y: 0
      }}
      transition={{
        duration: reduceMotion ? 0 : 0.4
      }}
      className="bg-white border border-slate-200 rounded-3xl py-16 px-6 text-center"
    >

      <div className="w-28 h-28 bg-blue-100 rounded-full mx-auto flex items-center justify-center mb-6">

        <SearchX
          size={52}
          strokeWidth={1.5}
          className="text-blue-600"
        />

      </div>

      <h2 className="text-3xl font-extrabold text-slate-900 mb-4">
        No Products Found
      </h2>

      <p className="max-w-md mx-auto text-slate-500 mb-8">
        We couldn't find any products matching your
        search or selected filters. Try adjusting your
        preferences to discover more products.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-4">

        <button
          type="button"
          onClick={onClearFilters}
          className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-semibold transition-colors"
        >

          <RefreshCw size={18} />

          Clear All Filters

        </button>

        <Link
          to="/"
          className="flex items-center justify-center gap-2 border border-blue-200 hover:bg-blue-50 px-6 py-3 rounded-xl font-semibold transition-colors"
          style={{ color: '#2563EB' }}
        >

          <House size={18} />

          Back to Home

        </Link>

      </div>

    </motion.section>
  );
}

export default EmptyProducts;

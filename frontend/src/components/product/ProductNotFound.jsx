
import { Link } from 'react-router-dom';

import {
  PackageSearch,
  ShoppingBag,
  House,
  ArrowRight
} from 'lucide-react';

import {
  motion,
  useReducedMotion
} from 'motion/react';

function ProductNotFound() {

  const reduceMotion = useReducedMotion();

  return (
    <section className="max-w-7xl mx-auto px-4 py-16 md:py-24">

      <motion.div
        initial={
          reduceMotion
            ? false
            : { opacity: 0, y: 25 }
        }
        animate={{
          opacity: 1,
          y: 0
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.5
        }}
        className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-3xl shadow-sm text-center px-6 py-12 md:p-16"
      >

        {/* Error Icon */}
        <motion.div
          initial={
            reduceMotion
              ? false
              : { scale: 0.8 }
          }
          animate={{ scale: 1 }}
          transition={{
            duration: reduceMotion ? 0 : 0.5
          }}
          className="w-28 h-28 mx-auto rounded-full bg-blue-100 flex items-center justify-center mb-6"
        >

          <PackageSearch
            size={56}
            className="text-blue-600"
          />

        </motion.div>

        {/* Error Code */}
        <p className="text-6xl md:text-7xl font-extrabold text-blue-600 mb-4">

          404

        </p>

        {/* Error Heading */}
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-5">

          Product Not Found

        </h1>

        {/* Error Description */}
        <p className="text-slate-500 leading-relaxed mb-8">

          Sorry, the product you are looking for
          could not be found. It may have been
          removed or the product link may be
          incorrect.

        </p>

        {/* Navigation Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">

          <Link
            to="/products"
            className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 px-6 py-4 rounded-xl font-semibold shadow-sm transition-colors"
            style={{ color: '#FFFFFF' }}
          >

            <ShoppingBag size={20} />

            Browse Products

            <ArrowRight
              size={18}
              className="group-hover:translate-x-1 transition-transform"
            />

          </Link>

          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border border-slate-200 hover:bg-slate-50 px-6 py-4 rounded-xl font-semibold transition-colors"
            style={{ color: '#475569' }}
          >

            <House size={20} />

            Back to Home

          </Link>

        </div>

        {/* Additional Message */}
        <div className="border-t border-slate-200 mt-10 pt-6">

          <p className="text-sm text-slate-500">

            Don't worry, there are plenty of
            other products to discover.

          </p>

        </div>

      </motion.div>

    </section>
  );
}

export default ProductNotFound;

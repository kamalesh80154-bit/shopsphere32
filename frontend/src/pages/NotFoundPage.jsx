
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { SearchX, Home, ArrowLeft } from 'lucide-react';

function NotFoundPage() {

  const reduceMotion = useReducedMotion();

  return (
    <section className="min-h-[65vh] flex items-center justify-center px-4 py-20">

      <motion.div
        initial={{
          opacity: reduceMotion ? 1 : 0,
          y: reduceMotion ? 0 : 25
        }}
        animate={{
          opacity: 1,
          y: 0
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.5
        }}
        className="max-w-xl mx-auto text-center"
      >

        <div className="w-28 h-28 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">

          <SearchX
            size={56}
            strokeWidth={1.5}
            className="text-blue-600"
          />

        </div>

        <h1 className="text-7xl md:text-9xl font-extrabold text-blue-600 mb-4">
          404
        </h1>

        <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4">
          Page Not Found
        </h2>

        <p className="text-slate-500 leading-relaxed mb-8">
          Oops! The page you are looking for may have been
          moved, removed or does not exist.
          Let's get you back to shopping.
        </p>

        <Link
          to="/"
          className="inline-flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 rounded-xl px-7 py-4 font-semibold transition-colors"
          style={{ color: '#FFFFFF' }}
        >

          <ArrowLeft size={20} />

          Back to Homepage

          <Home size={20} />

        </Link>

      </motion.div>

    </section>
  );
}

export default NotFoundPage;

import { Link } from 'react-router-dom';

import {
  ShoppingCart,
  ArrowRight,
  House
} from 'lucide-react';

import {
  motion,
  useReducedMotion
} from 'motion/react';

function EmptyCart() {

  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white border border-slate-200 rounded-3xl p-8 md:p-16 text-center shadow-sm"
    >

      <motion.div
        animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
        transition={{
          duration: 2.5,
          repeat: Infinity,
          ease: 'easeInOut'
        }}
        className="w-32 h-32 bg-blue-50 rounded-full mx-auto flex items-center justify-center mb-7"
      >
        <ShoppingCart
          size={60}
          className="text-blue-600"
        />
      </motion.div>

      <h2 className="text-3xl font-extrabold mb-3">
        Your cart is empty
      </h2>

      <p className="text-slate-500 max-w-md mx-auto mb-8">
        Looks like you haven't added anything yet.
        Explore our collection and discover something you'll love.
      </p>

      <div className="flex flex-wrap justify-center gap-3">

        <Link
          to="/products"
          style={{ color: '#FFFFFF' }}
          className="inline-flex items-center gap-3 bg-blue-600 hover:bg-blue-700 rounded-xl px-6 py-4 font-semibold transition-colors"
        >
          Start Shopping
          <ArrowRight size={20} />
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-3 border border-slate-200 hover:bg-slate-50 rounded-xl px-6 py-4 font-semibold transition-colors"
        >
          <House size={20} />
          Back to Home
        </Link>

      </div>

    </motion.div>
  );
}

export default EmptyCart;
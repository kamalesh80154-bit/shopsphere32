
import {
  motion,
  useReducedMotion
} from 'motion/react';

import ProductCard from './ProductCard';
import EmptyProducts from './EmptyProducts';

function ProductGrid({
  products,
  viewMode = 'grid',
  onClearFilters
}) {

  const reduceMotion = useReducedMotion();

  if (products.length === 0) {

    return (
      <EmptyProducts
        onClearFilters={onClearFilters}
      />
    );
  }

  return (
    <motion.div
      layout={!reduceMotion}
      className={
        viewMode === 'grid'
          ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6'
          : 'grid grid-cols-1 gap-5'
      }
    >

      {products.map((product) => (

        <motion.div
          key={product.id}
          layout={!reduceMotion}
          initial={{
            opacity: reduceMotion ? 1 : 0,
            y: reduceMotion ? 0 : 15
          }}
          animate={{
            opacity: 1,
            y: 0
          }}
          transition={{
            duration: reduceMotion ? 0 : 0.25
          }}
          className="h-full min-w-0"
        >

          <ProductCard
            product={product}
            viewMode={viewMode}
          />

        </motion.div>

      ))}

    </motion.div>
  );
}

export default ProductGrid;

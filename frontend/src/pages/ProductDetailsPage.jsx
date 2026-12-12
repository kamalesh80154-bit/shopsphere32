import { useEffect, useState } from 'react';

import { useParams } from 'react-router-dom';

import { motion, useReducedMotion } from 'motion/react';

// Common Components
import Breadcrumb from '../components/common/Breadcrumb';

// Product Components
import ProductGallery from '../components/product/ProductGallery';
import ProductInfo from '../components/product/ProductInfo';
import ProductActions from '../components/product/ProductActions';
import ProductTabs from '../components/product/ProductTabs';
import RelatedProducts from '../components/product/RelatedProducts';
import ProductNotFound from '../components/product/ProductNotFound';

import { mapProduct } from '../hooks/useCatalog';
import useRemote from '../hooks/useRemote';
import RequestState from '../components/common/RequestState';
function ProductDetailsPage() {
  // Read product ID from the URL
  const { productId } = useParams();

  const reduceMotion = useReducedMotion();

  const state = useRemote('/products/' + encodeURIComponent(productId));
  const raw = state.data;
  const [selected, setSelected] = useState('');
  const variants = raw?.variants.filter((v) => v.isActive) || [];
  const variant =
    variants.find((v) => v.id === selected) ||
    variants.find((v) => v.availableStock) ||
    variants[0];
  const category = raw?.category;
  const product = raw && mapProduct(raw, variant);
  const details = {
    description: product?.description,
    features: Array.isArray(raw?.metadata?.features)
      ? raw.metadata.features.filter((f) => typeof f === 'string')
      : [],
    specifications: {
      Brand: raw?.brand || '—',
      SKU: product?.sku,
      ...Object.fromEntries(
        Object.entries({ ...raw?.metadata?.specifications, ...variant?.attributes }).map(
          ([k, v]) => [k, String(v)],
        ),
      ),
    },
  };
  // Update browser tab title
  useEffect(() => {
    document.title = product ? `${product.name} | ShopSphere` : 'Product Not Found | ShopSphere';

    return () => {
      document.title = 'ShopSphere';
    };
  }, [product]);

  // Handle invalid product ID
  if (state.loading || (state.error && state.error.status !== 404))
    return <RequestState state={state} />;
  if (!product) {
    return <ProductNotFound />;
  }

  // Generate breadcrumb navigation
  const breadcrumbItems = [
    {
      label: 'Products',
      path: '/products',
    },
    {
      label: product.category,
      path: category ? `/products?category=${encodeURIComponent(category.slug)}` : '/products',
    },
    {
      label: product.name,
    },
  ];

  return (
    <section key={product.id} className="max-w-7xl mx-auto px-4 pb-16">
      {/* Breadcrumb Navigation */}
      <div className="py-6">
        <Breadcrumb items={breadcrumbItems} />
      </div>

      {/* Main Product Details */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 20 }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        transition={{
          duration: reduceMotion ? 0 : 0.4,
        }}
        className="bg-white border border-slate-200 rounded-3xl shadow-sm p-5 md:p-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
          {/* Left Section - Product Gallery */}
          <div className="min-w-0 lg:sticky lg:top-36">
            <ProductGallery product={product} />
          </div>

          {/* Right Section - Product Information */}
          <div className="min-w-0">
            <ProductInfo product={product} details={details} />

            {variants.length > 0 && (
              <label className="field my-4">
                Choose an option
                <select value={variant.id} onChange={(e) => setSelected(e.target.value)}>
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} · ₹{v.price} · {v.availableStock} available
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 my-4">
              <span>{product.availableStock ? product.availableStock + ' available' : 'Out of stock'}</span>
              <span>·</span>
              <span>{product.brand}</span>
              <span>·</span>
              <span>{product.sku}</span>
            </p>
            <ProductActions key={variant?.id} product={product} />
          </div>
        </div>
      </motion.div>

      {/* Product Information Tabs */}
      <ProductTabs product={product} details={details} />

      {/* Related Product Recommendations */}
      <RelatedProducts product={product} />
    </section>
  );
}

export default ProductDetailsPage;

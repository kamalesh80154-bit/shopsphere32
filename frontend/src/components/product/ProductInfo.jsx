import { useCatalog } from '../../hooks/useCatalog';

import { Star, CheckCircle2, Share2, Package } from 'lucide-react';

import { Link } from 'react-router-dom';
import { toast } from 'sonner';

import formatPrice from '../../utils/formatPrice';

function ProductInfo({ product, details }) {
  const { categoryData } = useCatalog();

  // Calculate product savings
  const savings = Math.max(0, product.originalPrice - product.price);

  // Calculate discount percentage
  const discount =
    product.originalPrice > product.price ? Math.round((savings / product.originalPrice) * 100) : 0;

  // Find the corresponding category
  const category = categoryData.find((item) => item.name === product.category);

  const categoryPath = category
    ? `/products?category=${encodeURIComponent(category.slug)}`
    : '/products';

  // Generate display product ID
  const productCode = product.sku;

  // Share product
  async function handleShare() {
    const productUrl = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({
          title: product.name,
          text: `Check out ${product.name} on ShopSphere!`,
          url: productUrl,
        });
      } else {
        await navigator.clipboard.writeText(productUrl);

        toast.success('Product link copied!', {
          description: 'You can now share this product with your friends.',
        });
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        toast.error('Unable to share product');
      }
    }
  }

  return (
    <div className="min-w-0">
      {/* Category and Share Button */}
      <div className="flex items-center justify-between gap-4 mb-5">
        <Link
          to={categoryPath}
          className="inline-flex items-center bg-blue-100 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-blue-200 transition-colors"
          style={{ color: '#2563EB' }}
        >
          {product.category}
        </Link>

        <button
          type="button"
          onClick={handleShare}
          aria-label="Share product"
          title="Share product"
          className="w-11 h-11 flex items-center justify-center bg-white border border-slate-200 rounded-full text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors"
        >
          <Share2 size={20} />
        </button>
      </div>

      {/* Product Name */}
      <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 leading-tight mb-5">
        {product.name}
      </h1>

      {/* Product Rating */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex items-center gap-1" aria-label={`Rated ${product.rating} out of 5`}>
          {Array.from({ length: 5 }, (_, index) => (
            <Star
              key={index}
              size={20}
              aria-hidden="true"
              className={
                index < Math.round(product.rating)
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300'
              }
            />
          ))}
        </div>

        <span className="font-bold text-slate-800">{product.rating}</span>

        <span className="text-sm text-slate-500">({product.reviews} reviews)</span>
      </div>

      <hr className="border-slate-200 mb-6" />

      {/* Product Pricing */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-4">
          {/* Selling Price */}
          <span className="text-4xl md:text-5xl font-extrabold text-slate-900">
            {formatPrice(product.price)}
          </span>

          {/* Original Price */}
          {discount > 0 && (
            <span className="text-lg text-slate-400 line-through">
              {formatPrice(product.originalPrice)}
            </span>
          )}

          {/* Discount Badge */}
          {discount > 0 && (
            <span className="bg-green-100 text-green-700 px-3 py-1.5 rounded-full text-sm font-bold">
              {discount}% OFF
            </span>
          )}
        </div>

        {/* Savings */}
        {savings > 0 && (
          <p className="text-green-600 font-semibold mt-3">You save {formatPrice(savings)}</p>
        )}
      </div>

      <hr className="border-slate-200 mb-6" />

      {/* Product Description */}
      <div className="mb-7">
        <h2 className="text-lg font-bold text-slate-900 mb-3">About This Product</h2>

        <p className="text-slate-600 leading-relaxed">
          {details?.description || product.description || 'No description provided.'}
        </p>
      </div>

      {/* Product Highlights */}
      {details?.features?.length > 0 && (
        <div className="mb-7">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Product Highlights</h2>

          <ul className="space-y-3">
            {details.features.map((feature, index) => (
              <li key={index} className="flex items-start gap-3">
                <CheckCircle2 size={19} className="text-green-600 shrink-0 mt-0.5" />

                <span className="text-slate-600">{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Product Identification */}
      <div className="flex items-center gap-3 bg-slate-100 rounded-xl px-4 py-3">
        <Package size={20} className="text-blue-600" />

        <span className="text-sm text-slate-500">Product ID:</span>

        <span className="text-sm font-semibold text-slate-800">{productCode}</span>
      </div>
    </div>
  );
}

export default ProductInfo;

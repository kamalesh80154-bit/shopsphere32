import { createContext, useContext } from 'react';
export const Catalog = createContext(null);
export const useCatalog = () => useContext(Catalog);
export function mapProduct(p, v) {
  const images = p.images?.map((i) => i.url);
  return {
    ...p,
    category: p.category?.name || '',
    categorySlug: p.category?.slug,
    image: images?.[0] || p.primaryImage || '/placeholder.svg',
    images,
    description: p.description || p.shortDescription,
    rating: p.avgRating,
    reviews: p.reviewCount,
    sku: v?.sku ?? p.sku,
    variantId: v?.id,
    price: v?.price ?? p.price,
    originalPrice: (v || p).compareAtPrice ?? (v || p).price,
    availableStock: v?.availableStock ?? p.availableStock,
  };
}

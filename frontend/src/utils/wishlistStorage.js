import productData from '../data/productData';

const STORAGE_KEY = 'shopsphere_wishlist';

export function loadWishlist() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) return [];

    const parsed = JSON.parse(stored);

    if (!Array.isArray(parsed)) return [];

    const ids = new Set(parsed.map(String));

    return productData.filter(
      (product) => ids.has(String(product.id))
    );

  } catch (error) {
    console.error('Unable to load wishlist:', error);
    return [];
  }
}

export function saveWishlist(items) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(items.map((item) => item.id))
    );
  } catch (error) {
    console.error('Unable to save wishlist:', error);
  }
}
import productData from '../data/productData';

const CART_STORAGE_KEY = 'shopsphere_cart';

export function loadCart() {
  try {
    const storedCart = localStorage.getItem(CART_STORAGE_KEY);

    if (!storedCart) return [];

    const parsedCart = JSON.parse(storedCart);

    if (!Array.isArray(parsedCart)) return [];

    const validCart = new Map();

    for (const item of parsedCart) {
      const product = productData.find(
        (product) => String(product.id) === String(item?.id)
      );

      const quantity = Number(item?.quantity);

      if (
        product &&
        Number.isInteger(quantity) &&
        quantity > 0
      ) {
        const previous = validCart.get(product.id);

        validCart.set(product.id, {
          ...product,
          quantity: Math.min(
            10,
            quantity + (previous?.quantity || 0)
          )
        });
      }
    }

    return Array.from(validCart.values());

  } catch (error) {
    console.error('Unable to load cart:', error);
    return [];
  }
}

export function saveCart(cart) {
  try {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify(cart)
    );
  } catch (error) {
    console.error('Unable to save cart:', error);
  }
}
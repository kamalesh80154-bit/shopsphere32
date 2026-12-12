import { useMemo, useState } from 'react';
import { LayoutGrid, Package } from 'lucide-react';
import { Catalog, mapProduct } from '../hooks/useCatalog';
import useRemote from '../hooks/useRemote';
import { ecommerceApi as api } from '../services/api';

const CATALOG_CACHE_KEY = 'shopsphere_catalog_cache_v1';

function readCachedCatalog() {
  try {
    const raw = sessionStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.products) && Array.isArray(parsed?.categories)) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

async function fetchCatalog() {
  const [categories, first] = await Promise.all([
    api.categories.list(),
    api.products.list({ limit: 50 }),
  ]);
  const records = [...first.data];
  for (let page = 2; page <= first.pagination.totalPages; page++) {
    records.push(...(await api.products.list({ limit: 50, page })).data);
  }
  const products = Array.from(new Map(records.map((p) => [p.id, mapProduct(p)])).values());
  const data = { products, categories: categories.data };
  try {
    sessionStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
  return { data };
}
export default function CatalogProvider({ children }) {
  const [cached] = useState(() => readCachedCatalog());
  const state = useRemote('catalog', fetchCatalog);
  const effectiveData = state.data || cached || null;
  const effectiveState = useMemo(
    () => (state.data || !cached ? state : { ...state, loading: false, data: cached }),
    [state, cached],
  );
  const products = useMemo(() => effectiveData?.products || [], [effectiveData]);
  const categories = useMemo(() => effectiveData?.categories || [], [effectiveData]);
  const categoryData = useMemo(
    () =>
      categories.map((c, i) => ({
        ...c,
        icon: Package,
        image: c.imageUrl || products.find((p) => p.categoryId === c.id)?.image || '/placeholder.svg',
        background: ['#dbeafe', '#ffedd5', '#dcfce7'][i % 3],
      })),
    [categories, products],
  );
  const categoryLinks = useMemo(
    () => [{ id: 0, name: 'All Products', slug: '', icon: LayoutGrid }, ...categoryData],
    [categoryData],
  );
  const navigationLinks = useMemo(
    () => [
      { id: 'home', name: 'Home', path: '/' },
      ...categoryLinks
        .slice(0, 4)
        .map((c) => ({ ...c, path: '/products?category=' + encodeURIComponent(c.slug) })),
      { id: 'deals', name: 'Deals', path: '/products?deals=true' },
    ],
    [categoryLinks],
  );
  const value = useMemo(
    () => ({
      state: effectiveState,
      products,
      categoryData,
      categoryLinks,
      filterCategories: categoryLinks,
      navigationLinks,
    }),
    [effectiveState, products, categoryData, categoryLinks, navigationLinks],
  );
  return <Catalog.Provider value={value}>{children}</Catalog.Provider>;
}

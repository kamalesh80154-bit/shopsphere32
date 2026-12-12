import RequestState from '../components/common/RequestState';
import { useCatalog } from '../hooks/useCatalog';

import { useState, useEffect, useRef } from 'react';

import { ShoppingBag, X, SlidersHorizontal, Sparkles } from 'lucide-react';

import Breadcrumb from '../components/common/Breadcrumb';

import ProductFilters from '../components/product/ProductFilters';
import ProductToolbar from '../components/product/ProductToolbar';
import ProductGrid from '../components/product/ProductGrid';

import useProductFilters from '../hooks/useProductFilters';

import { defaultFilters } from '../data/filterData';

import formatPrice from '../utils/formatPrice';

function ProductsPage() {
  const { filterCategories, state } = useCatalog();

  const [viewMode, setViewMode] = useState('grid');

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const filterDialogRef = useRef(null);

  const {
    filters,
    filteredProducts,
    page,
    pages,
    updateFilter,
    clearFilters,
    activeFilterCount,
    totalProducts,
    resultCount,
  } = useProductFilters();

  const selectedCategory = filterCategories.find((category) => category.slug === filters.category);

  const categoryName = selectedCategory?.name || filters.category;

  // Mobile Filter Dialog

  useEffect(() => {
    const dialog = filterDialogRef.current;

    if (mobileFiltersOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileFiltersOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileFiltersOpen]);

  // Dynamic Page Heading

  let pageTitle = 'Explore Our Products';

  let pageDescription = 'Discover quality products at incredible prices.';

  if (filters.category) {
    pageTitle = categoryName;

    pageDescription = `Discover our latest ${categoryName.toLowerCase()} collection.`;
  }

  if (filters.deals) {
    pageTitle = 'Exclusive Deals';

    pageDescription = 'Discover amazing products at discounted prices.';
  }

  if (filters.search) {
    pageTitle = `Search results for "${filters.search}"`;

    pageDescription = `${resultCount} matching products found in our collection.`;
  }

  // Breadcrumb Items

  const breadcrumbItems = [
    {
      label: 'Products',
      path: '/products',
    },
  ];

  if (filters.category) {
    breadcrumbItems.push({
      label: categoryName,
    });
  }

  // Active Filter Chips

  const activeChips = [];

  if (filters.category) {
    activeChips.push({
      key: 'category',
      label: categoryName,
    });
  }

  if (filters.search) {
    activeChips.push({
      key: 'search',
      label: `Search: ${filters.search}`,
    });
  }

  if (filters.maxPrice !== defaultFilters.maxPrice) {
    activeChips.push({
      key: 'maxPrice',
      label: `Under ${formatPrice(filters.maxPrice)}`,
    });
  }

  if (filters.rating > 0) {
    activeChips.push({
      key: 'rating',
      label: `${filters.rating} Stars & Above`,
    });
  }

  if (filters.discount > 0) {
    activeChips.push({
      key: 'discount',
      label: `${filters.discount}% Off & Above`,
    });
  }

  if (filters.deals) {
    activeChips.push({
      key: 'deals',
      label: 'Deals Only',
    });
  }

  return (
    <section className="max-w-7xl mx-auto px-4 pb-16">
      {/* Breadcrumb Navigation */}

      <Breadcrumb items={breadcrumbItems} />

      {/* Catalogue Banner */}

      <div className="relative overflow-hidden bg-gradient-to-r from-blue-100 to-blue-50 rounded-3xl px-6 py-10 md:px-10 md:py-12 mb-8">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-blue-200 opacity-40 pointer-events-none" />

        <div className="absolute right-10 bottom-0 opacity-10 hidden md:block pointer-events-none">
          <ShoppingBag size={180} strokeWidth={1} className="text-blue-700" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-2 text-blue-700 text-sm font-bold mb-3">
            <Sparkles size={18} />
            THE SHOPSPHERE COLLECTION
          </div>

          <h1 className="text-3xl md:text-5xl font-extrabold text-[#172554] mb-4 break-words">
            {pageTitle}
          </h1>

          <p className="text-slate-600 max-w-xl">{pageDescription}</p>
        </div>
      </div>

      {/* Catalogue Layout */}

      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6 items-start">
        {/* Desktop Filters */}

        <div className="hidden lg:block">
          <ProductFilters
            filters={filters}
            updateFilter={updateFilter}
            clearFilters={clearFilters}
            activeFilterCount={activeFilterCount}
          />
        </div>

        {/* Main Product Catalogue */}

        <div className="min-w-0 space-y-6">
          <ProductToolbar
            resultCount={resultCount}
            totalProducts={totalProducts}
            sort={filters.sort}
            onSortChange={(value) => updateFilter('sort', value)}
            viewMode={viewMode}
            onViewChange={setViewMode}
            onOpenFilters={() => setMobileFiltersOpen(true)}
            activeFilterCount={activeFilterCount}
          />

          {/* Active Filter Chips */}

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-600 mr-1">Active Filters:</span>

              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => updateFilter(chip.key, defaultFilters[chip.key])}
                  aria-label={`Remove filter: ${chip.label}`}
                  className="flex items-center gap-2 bg-blue-50 border border-blue-200 text-blue-700 text-sm font-medium px-3 py-2 rounded-full hover:bg-blue-100 transition-colors max-w-full"
                >
                  <span className="break-all">{chip.label}</span>

                  <X size={15} className="shrink-0" />
                </button>
              ))}

              <button
                type="button"
                onClick={clearFilters}
                className="text-sm font-semibold text-red-600 hover:text-red-700 px-2 py-2"
              >
                Clear All
              </button>
            </div>
          )}

          {/* Product Results */}

          <RequestState state={state}>
            <ProductGrid
              products={filteredProducts}
              viewMode={viewMode}
              onClearFilters={clearFilters}
            />
            {pages > 1 && (
              <nav className="flex items-center justify-center gap-4 my-6">
                <button
                  className="action"
                  disabled={page === 1}
                  onClick={() => updateFilter('page', page - 1)}
                >
                  Previous
                </button>
                {page} / {pages}
                <button
                  className="action"
                  disabled={page === pages}
                  onClick={() => updateFilter('page', page + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </RequestState>
        </div>
      </div>

      {/* Mobile Filter Drawer */}

      <dialog
        ref={filterDialogRef}
        aria-labelledby="mobile-filter-title"
        onClose={() => setMobileFiltersOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setMobileFiltersOpen(false);
          }
        }}
        className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-dvh w-[90vw] max-w-sm bg-white p-0 backdrop:bg-black/50 overflow-y-auto"
      >
        <div className="min-h-full bg-white">
          {/* Drawer Header */}

          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={22} className="text-blue-600" />

              <h2 id="mobile-filter-title" className="text-xl font-bold">
                Filter Products
              </h2>
            </div>

            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setMobileFiltersOpen(false)}
              className="p-2 rounded-lg hover:bg-slate-100"
            >
              <X size={24} />
            </button>
          </div>

          {/* Drawer Filters */}

          <div className="p-4">
            {mobileFiltersOpen && (
              <ProductFilters
                filters={filters}
                updateFilter={updateFilter}
                clearFilters={clearFilters}
                activeFilterCount={activeFilterCount}
              />
            )}
          </div>

          {/* Show Results Button */}

          <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-xl py-4 font-bold transition-colors"
            >
              Show {resultCount} Products
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}

export default ProductsPage;

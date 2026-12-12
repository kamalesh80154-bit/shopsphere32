import { useCatalog } from '../../hooks/useCatalog';

import { SlidersHorizontal, Star, Tag } from 'lucide-react';

import { priceConfig, ratingOptions, discountOptions } from '../../data/filterData';

import formatPrice from '../../utils/formatPrice';

function ProductFilters({ filters, updateFilter, clearFilters, activeFilterCount }) {
  const { filterCategories } = useCatalog();

  return (
    <aside className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
      <label className="flex gap-2 mb-4">
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(e) => updateFilter('inStock', e.target.checked)}
        />
        In stock only
      </label>

      <div className="flex items-center justify-between gap-3 pb-5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={21} className="text-blue-600" />

          <h2 className="text-xl font-bold">Filters</h2>

          {activeFilterCount > 0 && (
            <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-1 rounded-full">
              {activeFilterCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={clearFilters}
          className="text-sm font-semibold text-blue-600 hover:text-blue-800"
        >
          Clear All
        </button>
      </div>

      {/* Category Filter */}

      <fieldset className="py-6 border-b border-slate-200">
        <legend className="font-bold text-slate-900 pt-5">Categories</legend>

        <div className="space-y-3">
          {filterCategories.map((category) => (
            <label key={category.id} className="flex items-center gap-3 cursor-pointer">
              <input
                type="radio"
                name="category"
                checked={filters.category === category.slug}
                onChange={() => updateFilter('category', category.slug)}
                className="w-4 h-4 accent-blue-600"
              />

              <span className="text-sm text-slate-700">{category.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Price Range */}

      <fieldset className="py-6 border-b border-slate-200">
        <legend className="font-bold text-slate-900 pt-5">Price Range</legend>

        <p className="text-2xl font-extrabold text-blue-600 mb-4">
          {filters.maxPrice === priceConfig.max ? 'All prices' : formatPrice(filters.maxPrice)}
        </p>

        <input
          type="range"
          min={priceConfig.min}
          max={priceConfig.max}
          step={priceConfig.step}
          value={filters.maxPrice}
          aria-label="Maximum product price"
          onChange={(event) =>
            updateFilter('maxPrice', Number(event.target.value), { replace: true })
          }
          className="w-full accent-blue-600 cursor-pointer"
        />

        <div className="flex justify-between text-xs text-slate-500 mt-2">
          <span>{formatPrice(priceConfig.min)}</span>

          <span>{formatPrice(priceConfig.max)}</span>
        </div>
      </fieldset>

      {/* Rating Filter */}

      <fieldset className="py-6 border-b border-slate-200">
        <legend className="font-bold text-slate-900 pt-5">Customer Ratings</legend>

        <div className="space-y-3">
          {ratingOptions.map((option) => (
            <label key={option.value} className="flex items-center gap-3 cursor-pointer">
              <input
                type="radio"
                name="rating"
                checked={filters.rating === option.value}
                onChange={() => updateFilter('rating', option.value)}
                className="w-4 h-4 accent-blue-600"
              />

              {option.value === 0 ? (
                <span className="text-sm text-slate-700">All Ratings</span>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        size={15}
                        className={
                          index < option.value ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }
                      />
                    ))}
                  </div>

                  <span className="text-xs text-slate-600">& Above</span>
                </div>
              )}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Discount Filter */}

      <fieldset className="py-6 border-b border-slate-200">
        <legend className="font-bold text-slate-900 pt-5">Discount</legend>

        <div className="space-y-3">
          {discountOptions.map((option) => (
            <label key={option.value} className="flex items-center gap-3 cursor-pointer">
              <input
                type="radio"
                name="discount"
                checked={filters.discount === option.value}
                onChange={() => updateFilter('discount', option.value)}
                className="w-4 h-4 accent-blue-600"
              />

              <span className="text-sm text-slate-700">{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Deals Filter */}

      <div className="pt-5">
        <label className="flex items-center gap-3 bg-orange-50 rounded-xl p-4 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.deals}
            onChange={(event) => updateFilter('deals', event.target.checked)}
            className="w-4 h-4 accent-orange-600"
          />

          <Tag size={18} className="text-orange-600" />

          <span className="text-sm font-semibold text-orange-700">Show Deals Only</span>
        </label>
      </div>
    </aside>
  );
}

export default ProductFilters;

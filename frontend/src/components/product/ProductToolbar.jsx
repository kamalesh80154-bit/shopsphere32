
import {
  LayoutGrid,
  List,
  SlidersHorizontal
} from 'lucide-react';

import { sortOptions } from '../../data/filterData';

function ProductToolbar({
  resultCount,
  totalProducts,
  sort,
  onSortChange,
  viewMode,
  onViewChange,
  onOpenFilters,
  activeFilterCount
}) {

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-4">

        {/* Product Count */}

        <div>

          <h2
            aria-live="polite"
            className="text-lg font-bold text-slate-900"
          >
            {resultCount} {resultCount === 1 ? 'Product' : 'Products'} Found
          </h2>

          <p className="text-sm text-slate-500">
            Showing {resultCount} of {totalProducts} products
          </p>

        </div>

        <div className="flex flex-wrap items-center gap-3">

          {/* Mobile Filters */}

          <button
            type="button"
            onClick={onOpenFilters}
            className="lg:hidden flex items-center gap-2 border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold hover:border-blue-500"
          >

            <SlidersHorizontal size={18} />

            Filters

            {activeFilterCount > 0 && (
              <span className="bg-blue-600 text-white text-xs px-2 py-1 rounded-full">
                {activeFilterCount}
              </span>
            )}

          </button>

          {/* Sorting */}

          <div className="flex items-center gap-2">

            <label
              htmlFor="product-sort"
              className="hidden sm:block text-sm text-slate-500"
            >
              Sort by:
            </label>

            <select
              id="product-sort"
              aria-label="Sort products"
              value={sort}
              onChange={(event) =>
                onSortChange(event.target.value)
              }
              className="bg-white border border-slate-200 rounded-xl px-3 py-3 text-sm font-medium outline-none focus:border-blue-500 cursor-pointer"
            >

              {sortOptions.map((option) => (

                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>

              ))}

            </select>

          </div>

          {/* View Controls */}

          <div className="flex items-center bg-slate-100 rounded-xl p-1">

            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              onClick={() => onViewChange('grid')}
              className={`p-2.5 rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:text-blue-600'
              }`}
            >

              <LayoutGrid size={20} />

            </button>

            <button
              type="button"
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              onClick={() => onViewChange('list')}
              className={`p-2.5 rounded-lg transition-colors ${
                viewMode === 'list'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:text-blue-600'
              }`}
            >

              <List size={20} />

            </button>

          </div>

        </div>

      </div>

    </div>
  );
}

export default ProductToolbar;

import { useCatalog } from '../hooks/useCatalog';

import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  defaultFilters,
  priceConfig,
  ratingOptions,
  discountOptions,
  sortOptions,
} from '../data/filterData';

function getDiscount(product) {
  if (!product.originalPrice || product.originalPrice <= product.price) {
    return 0;
  }

  return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
}

function readNumber(params, key, fallback, min, max) {
  const rawValue = params.get(key);

  if (rawValue === null || rawValue.trim() === '') {
    return fallback;
  }

  const value = Number(rawValue);

  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, value));
}

function useProductFilters() {
  const { products } = useCatalog();

  const [searchParams, setSearchParams] = useSearchParams();

  const category = searchParams.get('category') || '';

  const search = searchParams.get('search') || '';

  const maxPrice = readNumber(
    searchParams,
    'maxPrice',
    defaultFilters.maxPrice,
    priceConfig.min,
    priceConfig.max,
  );

  const requestedRating = Number(searchParams.get('rating') || 0);

  const rating = ratingOptions.some((option) => option.value === requestedRating)
    ? requestedRating
    : 0;

  const requestedDiscount = Number(searchParams.get('discount') || 0);

  const discount = discountOptions.some((option) => option.value === requestedDiscount)
    ? requestedDiscount
    : 0;

  const deals = searchParams.get('deals') === 'true';

  const requestedSort = searchParams.get('sort') || defaultFilters.sort;

  const sort = sortOptions.some((option) => option.value === requestedSort)
    ? requestedSort
    : defaultFilters.sort;

  const inStock = searchParams.get('inStock') === 'true';
  const filters = { inStock, category, search, maxPrice, rating, discount, deals, sort };

  const filteredProducts = useMemo(() => {
    let results = inStock ? products.filter((p) => p.inStock) : [...products];

    // Category filter

    if (category) {
      results = results.filter((p) => p.categorySlug === category);
    }

    // Search filter

    if (search.trim()) {
      const keywords = search.trim().toLowerCase().split(/\s+/);

      results = results.filter((product) => {
        const searchableText = [
          product.name,
          product.category,
          product.brand || '',
          product.sku,
          product.description || '',
        ]
          .join(' ')
          .toLowerCase();

        return keywords.every((keyword) => searchableText.includes(keyword));
      });
    }

    // Price filter

    results = results.filter(
      (product) => maxPrice === defaultFilters.maxPrice || product.price <= maxPrice,
    );

    // Rating filter

    if (rating > 0) {
      results = results.filter((product) => product.rating >= rating);
    }

    // Discount filter

    if (discount > 0) {
      results = results.filter((product) => getDiscount(product) >= discount);
    }

    // Deals filter

    if (deals) {
      results = results.filter((product) => getDiscount(product) > 0);
    }

    // Sorting

    switch (sort) {
      case 'price-low':
        results.sort((a, b) => a.price - b.price);

        break;

      case 'price-high':
        results.sort((a, b) => b.price - a.price);

        break;

      case 'rating':
        results.sort((a, b) => b.rating - a.rating);

        break;

      case 'discount':
        results.sort((a, b) => getDiscount(b) - getDiscount(a));

        break;

      case 'name-asc':
        results.sort((a, b) => a.name.localeCompare(b.name));

        break;

      case 'name-desc':
        results.sort((a, b) => b.name.localeCompare(a.name));

        break;

      default:
        results.sort((a, b) => b.reviews - a.reviews);

        break;
    }

    return results;
  }, [products, inStock, category, search, maxPrice, rating, discount, deals, sort]);

  function updateFilter(key, value, options = {}) {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      if (key !== 'page') params.delete('page');

      if (
        value === defaultFilters[key] ||
        value === '' ||
        value === false ||
        value === null ||
        value === undefined
      ) {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }

      return params;
    }, options);
  }

  function clearFilters() {
    setSearchParams({});
  }

  const activeFilterCount = [
    inStock,
    category !== '',
    search !== '',
    maxPrice !== defaultFilters.maxPrice,
    rating > 0,
    discount > 0,
    deals,
  ].filter(Boolean).length;

  const pages = Math.ceil(filteredProducts.length / 8);
  const page = Math.max(1, Math.min(pages, parseInt(searchParams.get('page')) || 1));
  return {
    filters,
    filteredProducts: filteredProducts.slice((page - 1) * 8, page * 8),
    page,
    pages,
    updateFilter,
    clearFilters,
    activeFilterCount,
    totalProducts: products.length,
    resultCount: filteredProducts.length,
  };
}

export default useProductFilters;

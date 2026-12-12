export const priceConfig = {
  min: 0,
  max: 50000,
  step: 500,
};

export const ratingOptions = [
  { label: 'All Ratings', value: 0 },
  { label: '4 Stars & Above', value: 4 },
  { label: '3 Stars & Above', value: 3 },
  { label: '2 Stars & Above', value: 2 },
  { label: '1 Star & Above', value: 1 },
];

export const discountOptions = [
  { label: 'All Discounts', value: 0 },
  { label: '10% & Above', value: 10 },
  { label: '20% & Above', value: 20 },
  { label: '30% & Above', value: 30 },
  { label: '40% & Above', value: 40 },
  { label: '50% & Above', value: 50 },
];

export const sortOptions = [
  {
    label: 'Popularity',
    value: 'popularity',
  },
  {
    label: 'Price: Low to High',
    value: 'price-low',
  },
  {
    label: 'Price: High to Low',
    value: 'price-high',
  },
  {
    label: 'Highest Rated',
    value: 'rating',
  },
  {
    label: 'Biggest Discount',
    value: 'discount',
  },
  {
    label: 'Name: A to Z',
    value: 'name-asc',
  },
  {
    label: 'Name: Z to A',
    value: 'name-desc',
  },
];

export const defaultFilters = {
  category: '',
  search: '',
  maxPrice: priceConfig.max,
  rating: 0,
  discount: 0,
  inStock: false,
  deals: false,
  sort: 'popularity',
};

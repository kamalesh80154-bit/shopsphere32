
import {
  LayoutGrid,
  Headphones,
  Shirt,
  Armchair,
  Sparkles,
  Dumbbell,
  Watch
} from 'lucide-react';

export const categoryLinks = [
  {
    id: 1,
    name: "All Products",
    slug: "",
    icon: LayoutGrid
  },
  {
    id: 2,
    name: "Electronics",
    slug: "electronics",
    icon: Headphones
  },
  {
    id: 3,
    name: "Fashion",
    slug: "fashion",
    icon: Shirt
  },
  {
    id: 4,
    name: "Home & Living",
    slug: "home-living",
    icon: Armchair
  },
  {
    id: 5,
    name: "Beauty",
    slug: "beauty",
    icon: Sparkles
  },
  {
    id: 6,
    name: "Sports",
    slug: "sports",
    icon: Dumbbell
  },
  {
    id: 7,
    name: "Accessories",
    slug: "accessories",
    icon: Watch
  }
];

export const navigationLinks = [
  {
    id: 1,
    name: "Home",
    path: "/"
  },
  {
    id: 2,
    name: "Electronics",
    path: "/products?category=electronics"
  },
  {
    id: 3,
    name: "Fashion",
    path: "/products?category=fashion"
  },
  {
    id: 4,
    name: "Home & Living",
    path: "/products?category=home-living"
  },
  {
    id: 5,
    name: "Accessories",
    path: "/products?category=accessories"
  },
  {
    id: 6,
    name: "Deals",
    path: "/products?deals=true"
  }
];

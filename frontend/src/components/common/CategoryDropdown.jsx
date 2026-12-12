import { useCatalog } from '../../hooks/useCatalog';

import { useState, useEffect, useRef } from 'react';

import { Link } from 'react-router-dom';

import { Menu, ChevronDown, ChevronRight } from 'lucide-react';

function CategoryDropdown() {
  const { categoryLinks } = useCatalog();

  const [isOpen, setIsOpen] = useState(false);

  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick);

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);

      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  return (
    <div ref={dropdownRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-expanded={isOpen}
        aria-controls="category-dropdown"
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-xl font-semibold text-sm transition-colors"
      >
        <Menu size={20} />
        All Categories
        <ChevronDown size={17} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          id="category-dropdown"
          className="absolute left-0 top-full mt-3 w-64 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-50 transition-all duration-150"
        >
          {categoryLinks.map((category) => {
            const Icon = category.icon;

            const destination = category.slug
              ? `/products?category=${category.slug}`
              : '/products';

            return (
              <Link
                key={category.id}
                to={destination}
                onClick={() => setIsOpen(false)}
                className="group flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-blue-50 transition-colors"
              >
                <Icon size={20} className="text-blue-600 shrink-0" />

                <span className="flex-1 text-sm font-medium text-slate-700 group-hover:text-blue-600">
                  {category.name}
                </span>

                <ChevronRight size={16} className="text-slate-400" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default CategoryDropdown;

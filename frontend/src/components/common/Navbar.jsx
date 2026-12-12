import { useCatalog } from '../../hooks/useCatalog';

import { Link, useLocation } from 'react-router-dom';

import CategoryDropdown from './CategoryDropdown';

function Navbar() {
  const { navigationLinks } = useCatalog();

  const location = useLocation();

  const currentPath = location.pathname + location.search;

  return (
    <nav aria-label="Main navigation" className="border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4 md:gap-8">
        <CategoryDropdown />

        <div className="flex flex-1 items-center gap-6 md:gap-8 overflow-x-auto whitespace-nowrap min-w-0">
          {navigationLinks.map((link) => {
            const isActive = currentPath === link.path;

            return (
              <Link
                key={link.id}
                to={link.path}
                aria-current={isActive ? 'page' : undefined}
                className="relative shrink-0 py-3 text-sm font-semibold transition-colors"
              >
                <span
                  className={
                    isActive
                      ? 'text-blue-700'
                      : link.name === 'Deals'
                        ? 'text-orange-700 hover:text-orange-800'
                        : 'text-slate-700 hover:text-blue-700'
                  }
                >
                  {link.name}
                </span>

                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;

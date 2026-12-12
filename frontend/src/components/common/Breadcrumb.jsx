
import { Link } from 'react-router-dom';
import { House, ChevronRight } from 'lucide-react';

function Breadcrumb({ items = [] }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="py-4"
    >
      <ol className="flex flex-wrap items-center gap-2 text-sm">

        <li>
          <Link
            to="/"
            className="flex items-center gap-2"
          >
            <House
              size={17}
              className="text-slate-500"
            />

            <span className="text-slate-500 hover:text-blue-600 transition-colors">
              Home
            </span>
          </Link>
        </li>

        {items.map((item, index) => {

          const isLast = index === items.length - 1;

          return (
            <li
              key={index}
              className="flex items-center gap-2"
            >

              <ChevronRight
                size={15}
                className="text-slate-400"
              />

              {isLast || !item.path ? (

                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="font-semibold text-blue-600"
                >
                  {item.label}
                </span>

              ) : (

                <Link to={item.path}>
                  <span className="text-slate-500 hover:text-blue-600 transition-colors">
                    {item.label}
                  </span>
                </Link>

              )}

            </li>
          );
        })}

      </ol>
    </nav>
  );
}

export default Breadcrumb;

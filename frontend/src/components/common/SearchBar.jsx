
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';

function SearchBar() {

  const [searchQuery, setSearchQuery] = useState('');

  const navigate = useNavigate();

  function handleSearch(event) {

    event.preventDefault();

    const query = searchQuery.trim();

    if (!query) {
      return;
    }

    navigate(
      `/products?search=${encodeURIComponent(query)}`
    );
  }

  return (
    <form
      onSubmit={handleSearch}
      role="search"
      className="flex items-center gap-3 w-full bg-slate-100 border border-transparent focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 rounded-xl pl-4 pr-2 py-2 transition-all"
    >

      <Search
        size={20}
        className="text-slate-500 shrink-0"
      />

      <input
        type="text"
        value={searchQuery}
        onChange={(event) =>
          setSearchQuery(event.target.value)
        }
        placeholder="Search for products, brands and more..."
        aria-label="Search products"
        className="w-full min-w-0 bg-transparent outline-none text-sm"
      />

      {searchQuery && (
        <button
          type="button"
          onClick={() => setSearchQuery('')}
          aria-label="Clear search"
          className="text-slate-400 hover:text-slate-700"
        >
          <X size={18} />
        </button>
      )}

      <button
        type="submit"
        aria-label="Submit search"
        className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-2.5 transition-colors"
      >
        <Search size={19} />
      </button>

    </form>
  );
}

export default SearchBar;


import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import optimizeImageUrl, { buildUnsplashSrcSet } from '../../utils/imageUrl';

function CategoryCard({ category }) {
  const navigate = useNavigate();

  function handleCategoryClick() {
    navigate(`/products?category=${encodeURIComponent(category.slug)}`);
  }

  return (
    <button
      type="button"
      onClick={handleCategoryClick}
      className="group flex flex-col items-center gap-4 w-full motion-safe:hover:-translate-y-1.5 motion-safe:active:scale-97 transition-transform duration-300"
    >
      <div
        className="w-full max-w-[160px] aspect-square rounded-full overflow-hidden shadow-sm group-hover:shadow-lg transition-shadow"
        style={{
          backgroundColor: category.background,
        }}
      >
        <img
          src={optimizeImageUrl(category.image, 200)}
          srcSet={buildUnsplashSrcSet(category.image, [160, 240, 320])}
          sizes="(max-width: 639px) 42vw, 160px"
          alt={category.name}
          loading="lazy"
          decoding="async"
          width={160}
          height={160}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
      </div>

      <h3 className="text-sm md:text-base font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
        {category.name}
      </h3>
    </button>
  );
}

export default memo(CategoryCard);

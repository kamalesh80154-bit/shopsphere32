import { useCatalog } from '../../hooks/useCatalog';

import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight, Pause, Play } from 'lucide-react';
import bannerData from '../../data/bannerData';
import { Link } from 'react-router-dom';
import optimizeImageUrl, { buildUnsplashSrcSet } from '../../utils/imageUrl';

function HeroBanner() {
  const { products } = useCatalog();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const item = products.filter((p) => p.isFeatured)[activeSlide] || products[activeSlide];
  const fallbackSlide = bannerData[activeSlide];
  const slide = {
    ...fallbackSlide,
    title: item?.name || fallbackSlide.title,
    image: item?.image || fallbackSlide.image,
    imageAlt: item?.name || fallbackSlide.imageAlt,
    description: item?.description || fallbackSlide.description,
    buttonText: item ? 'Explore' : fallbackSlide.buttonText,
    tag: item ? 'ShopSphere' : fallbackSlide.tag,
  };

  // Automatically change slides every 5 seconds
  useEffect(() => {
    if (isPaused || isHovered) return;

    const timer = setInterval(() => {
      setActiveSlide((previous) => (previous + 1) % bannerData.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [isPaused, isHovered]);

  // Previous slide
  function previousSlide() {
    setActiveSlide((previous) => (previous - 1 + bannerData.length) % bannerData.length);
  }

  // Next slide
  function nextSlide() {
    setActiveSlide((previous) => (previous + 1) % bannerData.length);
  }

  return (
    <section
      aria-label="Featured collections"
      className="max-w-7xl mx-auto px-4 py-6"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className="relative overflow-hidden rounded-3xl transition-colors duration-500"
        style={{ backgroundColor: slide.background }}
      >
        <div
          key={slide.id}
          className="grid md:grid-cols-2 items-center gap-8 p-8 md:p-16 pb-20 md:pb-20 min-h-[540px] md:h-[460px] md:min-h-[460px] transition-opacity duration-300"
        >
          {/* Banner Text */}
          <div style={{ color: slide.textColor }}>
            <p className="text-sm font-bold tracking-widest mb-4">{slide.tag}</p>

            <h2 className="text-3xl md:text-5xl font-extrabold leading-tight mb-5 line-clamp-2">
              {slide.title}
            </h2>

            <p className="text-lg opacity-80 mb-8 line-clamp-2">{slide.description}</p>

            {/* Shopping Navigation Link */}
            <Link
              to={item ? '/products/' + item.id : '/products'}
              className="group inline-flex items-center gap-3 rounded-xl px-6 py-4 font-semibold hover:opacity-90 transition-opacity"
              style={{
                backgroundColor: slide.textColor,
                color: '#FFFFFF',
              }}
            >
              {slide.buttonText}

              <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          {/* Banner Image */}
          <img
            src={optimizeImageUrl(slide.image, 640, 70)}
            srcSet={buildUnsplashSrcSet(slide.image, [480, 640], 70)}
            sizes="(max-width: 767px) 92vw, 640px"
            alt={slide.imageAlt}
            width={640}
            height={340}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="w-full h-[240px] md:h-[340px] object-cover rounded-2xl shadow-xl transition-transform duration-500"
          />
        </div>

        {/* Carousel Controls */}
        <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={previousSlide}
            aria-label="Previous slide"
            className="bg-white rounded-full p-2.5 shadow-sm hover:bg-slate-100"
          >
            <ChevronLeft size={20} />
          </button>

          {bannerData.map((bItem, index) => (
            <button
              key={bItem.id}
              type="button"
              onClick={() => setActiveSlide(index)}
              aria-label={`Go to slide ${index + 1}`}
              aria-pressed={activeSlide === index}
              className="flex min-h-7 min-w-7 items-center justify-center rounded-full p-2"
            >
              <span
                className={`block h-2.5 rounded-full transition-all duration-300 ${
                  activeSlide === index ? 'w-8 bg-slate-900' : 'w-2.5 bg-slate-500'
                }`}
              />
            </button>
          ))}

          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next slide"
            className="bg-white rounded-full p-2.5 shadow-sm hover:bg-slate-100"
          >
            <ChevronRight size={20} />
          </button>

          <button
            type="button"
            onClick={() => setIsPaused(!isPaused)}
            aria-label={isPaused ? 'Play slideshow' : 'Pause slideshow'}
            className="bg-white rounded-full p-2.5 shadow-sm hover:bg-slate-100"
          >
            {isPaused ? <Play size={18} /> : <Pause size={18} />}
          </button>
        </div>
      </div>
    </section>
  );
}

export default HeroBanner;

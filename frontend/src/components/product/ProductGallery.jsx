
import { useState, useEffect } from 'react';
import {
  motion,
  AnimatePresence,
  useReducedMotion
} from 'motion/react';

import {
  ZoomIn,
  Maximize2,
  X,
  ImageOff
} from 'lucide-react';

function ProductGallery({ product }) {

  const images =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [product.image];

  const [activeImage, setActiveImage] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [imageError, setImageError] = useState(false);

  const [zoomPosition, setZoomPosition] = useState({
    x: 50,
    y: 50
  });

  const reduceMotion = useReducedMotion();

  // Close fullscreen using Escape
  useEffect(() => {
    if (!isFullscreen) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsFullscreen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isFullscreen]);

  // Track mouse position for image zoom
  function handleMouseMove(event) {

    const rectangle =
      event.currentTarget.getBoundingClientRect();

    const x =
      ((event.clientX - rectangle.left) / rectangle.width) * 100;

    const y =
      ((event.clientY - rectangle.top) / rectangle.height) * 100;

    setZoomPosition({ x, y });
  }

  // Change selected image
  function handleImageSelect(index) {
    setActiveImage(index);
    setImageError(false);
    setIsZoomed(false);
  }

  return (
    <div className="min-w-0">

      {/* Main Product Image */}
      <div className="relative bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">

        {!imageError ? (
          <button
            type="button"
            onMouseEnter={() => setIsZoomed(true)}
            onMouseLeave={() => setIsZoomed(false)}
            onMouseMove={handleMouseMove}
            onClick={() => setIsFullscreen(true)}
            aria-label={`Enlarge ${product.name} image`}
            className="block w-full aspect-square overflow-hidden cursor-zoom-in"
          >

            <motion.img
              key={activeImage}
              src={images[activeImage]}
              alt={product.name}
              onError={() => setImageError(true)}
              animate={{
                scale: isZoomed && !reduceMotion ? 1.8 : 1
              }}
              transition={{
                duration: reduceMotion ? 0 : 0.25
              }}
              style={{
                transformOrigin:
                  `${zoomPosition.x}% ${zoomPosition.y}%`
              }}
              className="w-full h-full object-contain"
            />

          </button>
        ) : (
          <div className="aspect-square flex flex-col items-center justify-center bg-slate-100 text-slate-400">

            <ImageOff size={64} />

            <p className="mt-4 font-medium">
              Product image unavailable
            </p>

          </div>
        )}

        {/* Fullscreen Button */}
        {!imageError && (
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            aria-label="Open fullscreen image"
            className="absolute top-4 right-4 w-11 h-11 flex items-center justify-center bg-white rounded-full shadow-md hover:bg-blue-50 hover:text-blue-600 transition-colors"
          >
            <Maximize2 size={20} />
          </button>
        )}

      </div>

      {/* Zoom Instruction */}
      <div className="flex items-center justify-center gap-2 text-sm text-slate-500 mt-4">

        <ZoomIn size={17} />

        <span>
          Hover to zoom · Click to enlarge
        </span>

      </div>

      {/* Product Thumbnails */}
      <div className="flex flex-wrap gap-3 mt-5">

        {images.map((image, index) => (

          <button
            key={index}
            type="button"
            onClick={() => handleImageSelect(index)}
            aria-label={`Select product image ${index + 1}`}
            aria-pressed={activeImage === index}
            className={`w-20 h-20 md:w-24 md:h-24 p-1 rounded-xl overflow-hidden bg-white border-2 transition-all ${
              activeImage === index
                ? 'border-blue-600 shadow-md'
                : 'border-slate-200 hover:border-blue-400'
            }`}
          >

            <img
              src={image}
              alt={`${product.name} view ${index + 1}`}
              className="w-full h-full object-cover rounded-lg"
            />

          </button>

        ))}

      </div>

      {/* Fullscreen Image Preview */}
      <AnimatePresence>

        {isFullscreen && (

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reduceMotion ? 0 : 0.2
            }}
            onClick={() => setIsFullscreen(false)}
            className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Product image preview"
          >

            {/* Close Button */}
            <button
              type="button"
              autoFocus
              onClick={() => setIsFullscreen(false)}
              aria-label="Close image preview"
              className="absolute top-5 right-5 w-12 h-12 bg-white/15 hover:bg-white/25 text-white rounded-full flex items-center justify-center transition-colors"
            >
              <X size={26} />
            </button>

            {/* Enlarged Image */}
            <motion.img
              src={images[activeImage]}
              alt={product.name}
              initial={{
                scale: reduceMotion ? 1 : 0.9
              }}
              animate={{ scale: 1 }}
              exit={{
                scale: reduceMotion ? 1 : 0.9
              }}
              onClick={(event) => event.stopPropagation()}
              className="max-w-full max-h-[85vh] object-contain rounded-xl"
            />

            <p className="absolute bottom-5 text-white/70 text-sm">
              Press Esc to close
            </p>

          </motion.div>

        )}

      </AnimatePresence>

    </div>
  );
}

export default ProductGallery;

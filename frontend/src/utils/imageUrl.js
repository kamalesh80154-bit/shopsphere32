const LOCAL_HERO_URL_PREFIX = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e';

export default function optimizeImageUrl(url, width = 480, quality = 75) {
  if (!url || typeof url !== 'string') return url;
  if (url.startsWith('/images/hero-headphones') || url.startsWith(LOCAL_HERO_URL_PREFIX)) {
    return width <= 480 ? '/images/hero-headphones-480.webp' : '/images/hero-headphones-640.webp';
  }
  if (!url.includes('images.unsplash.com/')) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('w', String(width));
    parsed.searchParams.set('auto', 'format');
    parsed.searchParams.set('fit', 'crop');
    parsed.searchParams.set('q', String(quality));
    return parsed.toString();
  } catch {
    return url;
  }
}

export function buildUnsplashSrcSet(url, widths = [320, 480, 760], quality = 75) {
  if (!url || typeof url !== 'string') return undefined;
  if (url.startsWith('/images/hero-headphones') || url.startsWith(LOCAL_HERO_URL_PREFIX)) {
    return '/images/hero-headphones-480.webp 480w, /images/hero-headphones-640.webp 640w';
  }
  if (!url.includes('images.unsplash.com/')) {
    return undefined;
  }
  return widths
    .map((w) => `${optimizeImageUrl(url, w, quality)} ${w}w`)
    .join(', ');
}

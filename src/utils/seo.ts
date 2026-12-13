import {
  BRAND_NAME,
  buildJsonLdGraphObject,
  normalizeSeoPathname,
  resolvePublicRouteSeo,
} from '../seo/sosapientSeoConfig';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string | null): void {
  if (typeof document === 'undefined') return;
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    if (existing) existing.remove();
    return;
  }
  if (existing) {
    existing.setAttribute('href', href);
  } else {
    const link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', href);
    document.head.appendChild(link);
  }
}

function upsertJsonLd(graphObject: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  const existing = document.head.querySelector<HTMLScriptElement>(
    'script[type="application/ld+json"]'
  );
  if (!graphObject) {
    if (existing) existing.remove();
    return;
  }
  const serialized = JSON.stringify(graphObject);
  if (existing) {
    existing.textContent = serialized;
  } else {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = serialized;
    document.head.appendChild(script);
  }
}

export function applyRouteSeo(pathname: string, customTitle?: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const normalized = normalizeSeoPathname(pathname);
  const origin = window.location.origin;
  const { seo } = resolvePublicRouteSeo(normalized, customTitle);

  const canonicalUrl = `${origin}${normalized === '/' ? '/' : normalized}`;
  const ogImageUrl = `${origin}/og-image.svg`;

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertCanonical(seo.indexable ? canonicalUrl : null);

  upsertMeta('property', 'og:site_name', BRAND_NAME);
  upsertMeta('property', 'og:type', seo.ogType || 'website');
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:description', seo.description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImageUrl);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description);
  upsertMeta('name', 'twitter:image', ogImageUrl);

  const jsonLd = buildJsonLdGraphObject(origin, normalized, seo);
  upsertJsonLd(jsonLd);
}

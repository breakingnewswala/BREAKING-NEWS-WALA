import { buildArticleSeoPath } from './locationUtils';
import type { ArticleItem } from '../types';

/**
 * Multi-domain origin & share URL utilities.
 * Supports breakingnewswala.com (digital portal) and khabaridas.com (newspaper portal)
 * on the same hosting & database while preserving the visitor's active domain.
 */

const DEFAULT_FALLBACK_ORIGIN = 'https://breakingnewswala.com';

export function getActiveOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return DEFAULT_FALLBACK_ORIGIN;
}

export function getActiveHostname(): string {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.hostname.toLowerCase();
  }
  return 'breakingnewswala.com';
}

export function isKhabaridasDomain(): boolean {
  const host = getActiveHostname();
  return (
    host === 'khabaridas.com' ||
    host.endsWith('.khabaridas.com') ||
    host === 'khabridas.com' ||
    host.endsWith('.khabridas.com') ||
    host === 'khabareedas.com' ||
    host.endsWith('.khabareedas.com')
  );
}

export function getArticleShareUrl(
  slugOrArticle: string | (Partial<ArticleItem> & { id?: string; slug?: string })
): string {
  if (typeof slugOrArticle === 'object' && slugOrArticle !== null) {
    return `${getActiveOrigin()}${buildArticleSeoPath(slugOrArticle)}`;
  }
  const cleanId = encodeURIComponent(slugOrArticle);
  return `${getActiveOrigin()}/article/${cleanId}`;
}

export function getEpaperShareUrl(editionId: string, page?: number): string {
  const base = `${getActiveOrigin()}/epaper?editionId=${encodeURIComponent(editionId)}`;
  return typeof page === 'number' && page > 0 ? `${base}&page=${page}` : base;
}

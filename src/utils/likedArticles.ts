/**
 * BREAKING NEWS WALA (ब्रेकिंग न्यूज़ वाला)
 * Shared Like / Favorite (पसंदीदा खबरें) helper synced across all cards & ProfileScreen.
 */

const STORAGE_KEY = 'bnw_liked_articles';
const EVENT_NAME = 'bnw-liked-changed';

export function getLikedArticleIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function isArticleLiked(articleId: string): boolean {
  if (!articleId) return false;
  return getLikedArticleIds().includes(articleId);
}

export function toggleLikedArticle(articleId: string): boolean {
  if (!articleId) return false;
  const current = new Set(getLikedArticleIds());
  let nextLiked = false;
  if (current.has(articleId)) {
    current.delete(articleId);
    nextLiked = false;
  } else {
    current.add(articleId);
    nextLiked = true;
  }
  const arr = Array.from(current);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore quota errors
  }
  try {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: arr }));
  } catch {
    // ignore
  }
  return nextLiked;
}

export function subscribeLikedArticles(callback: (ids: string[]) => void): () => void {
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<string[]>).detail;
    callback(Array.isArray(detail) ? detail : getLikedArticleIds());
  };
  window.addEventListener(EVENT_NAME, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(EVENT_NAME, handler);
    window.removeEventListener('storage', handler);
  };
}

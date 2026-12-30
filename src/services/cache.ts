const CACHE_PREFIX = 'kms100_cache_';
const CACHE_TTL = 5 * 60 * 1000; // 5 минут

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

/** Получить кэш по ключу, если не истёк TTL */
export function getFromCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw);
    if (Date.now() - entry.timestamp > CACHE_TTL) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

/** Сохранить данные в кэш */
export function setToCache<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { data, timestamp: Date.now() };
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // localStorage full — ignore
  }
}

/** Удалить кэш по ключу */
export function removeFromCache(key: string): void {
  localStorage.removeItem(CACHE_PREFIX + key);
}

/** Сгенерировать ключ кэша из параметров запроса */
export function cacheKey(track?: string, showAll?: boolean): string {
  const parts = ['initiatives'];
  if (track && track !== 'all') parts.push(`track=${track}`);
  if (showAll) parts.push('all');
  return parts.join('&');
}

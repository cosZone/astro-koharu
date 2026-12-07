/**
 * OG Data API Handler
 *
 * Fetches Open Graph metadata for URLs using linkpeek.
 * Also manages the shared cache file at .cache/og-data.json
 */

import fs from 'node:fs';
import path from 'node:path';
import type { Context } from 'hono';
import { LinkpeekError, presets } from 'linkpeek';
import { preview } from 'linkpeek/node';

interface OGData {
  originUrl: string;
  url: string;
  title?: string;
  description?: string;
  image?: string | null;
  logo?: string | null;
  error?: string;
}

interface CacheEntry {
  data: OGData;
  timestamp: number;
}

interface CacheData {
  [url: string]: CacheEntry;
}

const CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days
const REQUEST_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 5;

/**
 * Get cache file path
 */
function getCachePath(projectRoot: string): string {
  return path.join(projectRoot, '.cache', 'og-data.json');
}

/**
 * Load cache from file
 */
function loadCache(projectRoot: string): CacheData {
  const cachePath = getCachePath(projectRoot);
  try {
    if (fs.existsSync(cachePath)) {
      const content = fs.readFileSync(cachePath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.warn('[OG Data API] Failed to load cache:', error);
  }
  return {};
}

/**
 * Save cache to file
 */
function saveCache(projectRoot: string, cache: CacheData): void {
  const cacheDir = path.join(projectRoot, '.cache');
  const cachePath = getCachePath(projectRoot);

  try {
    if (!fs.existsSync(cacheDir)) {
      fs.mkdirSync(cacheDir, { recursive: true });
    }
    fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2));
  } catch (error) {
    console.warn('[OG Data API] Failed to save cache:', error);
  }
}

/**
 * Fetch OG data from URL
 */
async function fetchOGData(url: string): Promise<OGData> {
  try {
    // linkpeek/node validates every redirect hop and pins each connection to its checked DNS answer.
    const metadata = await preview(url, {
      ...presets.quality,
      timeout: REQUEST_TIMEOUT_MS,
      maxRedirects: MAX_REDIRECTS,
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
      headers: { 'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7' },
    });

    if (metadata.statusCode < 200 || metadata.statusCode >= 300) {
      return {
        originUrl: url,
        url,
        error: `Failed to fetch: ${metadata.statusCode}`,
      };
    }

    return {
      originUrl: url,
      url: metadata.canonicalUrl || url,
      title: metadata.title ?? undefined,
      description: metadata.description ?? undefined,
      image: metadata.image,
      logo: metadata.favicon,
    };
  } catch (error) {
    if (error instanceof LinkpeekError && error.code === 'TIMEOUT') {
      return {
        originUrl: url,
        url,
        error: 'Request timeout',
      };
    }
    return {
      originUrl: url,
      url,
      error: error instanceof Error ? error.message : 'Failed to fetch',
    };
  }
}

/**
 * GET /api/cms/og-data?url=<url>
 *
 * Fetches OG data for a URL, using cache when available.
 */
export async function ogDataHandler(c: Context) {
  const projectRoot = c.get('projectRoot') as string;
  const url = c.req.query('url');

  if (!url) {
    return c.json({ error: 'Missing url parameter' }, 400);
  }

  // Validate URL
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return c.json({ error: 'Invalid URL protocol' }, 400);
    }
  } catch {
    return c.json({ error: 'Invalid URL' }, 400);
  }

  // Check cache first
  const cache = loadCache(projectRoot);
  const entry = cache[url];

  if (entry && Date.now() - entry.timestamp < CACHE_TTL) {
    return c.json(entry.data);
  }

  // Fetch fresh data
  const data = await fetchOGData(url);

  // Save to cache
  cache[url] = {
    data,
    timestamp: Date.now(),
  };
  saveCache(projectRoot, cache);

  return c.json(data);
}

/**
 * GET /api/cms/og-cache
 *
 * Returns the entire OG data cache for client-side use.
 */
export async function ogCacheHandler(c: Context) {
  const projectRoot = c.get('projectRoot') as string;
  const cache = loadCache(projectRoot);
  return c.json(cache);
}

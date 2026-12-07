/**
 * Build-time Open Graph metadata fetcher (linkpeek).
 * Never throws: failures are returned as an `error` field so callers can cache them.
 */

import { LinkpeekError, presets } from 'linkpeek';
import { preview } from 'linkpeek/node';

export interface OGData {
  originUrl: string;
  url: string;
  title?: string;
  description?: string;
  image?: string;
  logo?: string;
  error?: string;
  author?: string;
}

const TIMEOUT_MS = 5000; // 5 second timeout for the whole request, body included (most sites respond within 1-2s)

/**
 * Fetch OG data from a URL at build time using linkpeek.
 * With timeout to avoid hanging builds.
 */
export async function fetchOGData(url: string): Promise<OGData> {
  try {
    const metadata = await preview(url, {
      ...presets.quality,
      timeout: TIMEOUT_MS,
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
      headers: { 'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8,zh;q=0.7' },
    });

    if (metadata.statusCode < 200 || metadata.statusCode >= 300) {
      console.warn(`[Link Embed] Failed to fetch ${url}: ${metadata.statusCode}`);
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
      image: metadata.image ?? undefined,
      logo: metadata.favicon ?? undefined,
      author: metadata.author ?? undefined,
    };
  } catch (error) {
    if (error instanceof LinkpeekError && error.code === 'TIMEOUT') {
      console.warn(`[Link Embed] Timeout fetching ${url}`);
      return {
        originUrl: url,
        url,
        error: 'Request timeout',
      };
    }
    console.warn(`[Link Embed] Error fetching ${url}:`, error);
    return {
      originUrl: url,
      url,
      error: error instanceof Error ? error.message : 'Failed to fetch',
    };
  }
}

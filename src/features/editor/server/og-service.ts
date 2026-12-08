import type { LookupAddress } from 'node:dns';
import { LinkpeekError, type LinkpeekErrorCode, presets, preview } from 'linkpeek';
import { createPinnedFetch, type PinnedLookupResult } from 'linkpeek/node';
import type { OGData } from '../../../lib/markdown/og-fetcher';
import {
  OGRequestError,
  parsePublicUrl,
  type ResolveAddresses,
  resolveAddresses,
  validatePublicUrl,
  withAbort,
} from './public-url';

/** Sends one request without following redirects; `addresses` already passed the public-address check. */
type RequestPage = (url: URL, addresses: LookupAddress[], init?: RequestInit) => Promise<Response>;

export interface OGServiceOptions {
  timeoutMs?: number;
  maxHtmlBytes?: number;
  maxConcurrent?: number;
  maxCacheEntries?: number;
  successTtlMs?: number;
  failureTtlMs?: number;
  /** Dependency injection keeps SSRF, deadlines and cache tests offline. */
  resolve?: ResolveAddresses;
  request?: RequestPage;
  now?: () => number;
}

export const OG_SERVICE_DEFAULTS = {
  timeoutMs: 8000,
  maxHtmlBytes: 1024 * 1024,
  maxConcurrent: 4,
  maxCacheEntries: 256,
  successTtlMs: 60 * 60 * 1000,
  failureTtlMs: 30 * 1000,
} as const;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 5;
const HTML_TYPES = new Set(['text/html', 'application/xhtml+xml']);
const LINKPEEK_ERRORS: Partial<Record<LinkpeekErrorCode, string>> = {
  PRIVATE_NETWORK_BLOCKED: '仅支持公开网络上的网页',
  UNSUPPORTED_PROTOCOL: '仅支持 HTTP 或 HTTPS 链接',
  TOO_MANY_REDIRECTS: '网页重定向过多',
  TIMEOUT: '链接预览请求超时',
};

/** DNS is resolved and checked once per hop, then pinned into the actual connection. */
const requestPage: RequestPage = (url, addresses, init) =>
  createPinnedFetch({
    lookup: async () => addresses.map(({ address, family }): PinnedLookupResult => ({ address, family: family === 6 ? 6 : 4 })),
  })(url, init);

/** linkpeek wraps errors thrown by the hop fetch in FETCH_FAILED; never forward upstream details. */
function errorMessage(error: unknown): string {
  const cause = error instanceof LinkpeekError ? error.cause : error;
  if (cause instanceof OGRequestError) return cause.message;
  return (error instanceof LinkpeekError && LINKPEEK_ERRORS[error.code]) || '暂时无法获取链接预览';
}

export function createEditorOGService(options: OGServiceOptions = {}): (url: string) => Promise<OGData> {
  const config = { ...OG_SERVICE_DEFAULTS, ...options };
  const resolve = options.resolve ?? resolveAddresses;
  const request = options.request ?? requestPage;
  const now = options.now ?? Date.now;
  const cache = new Map<string, { data: OGData; expiresAt: number }>();
  const inFlight = new Map<string, Promise<OGData>>();

  async function safeMetadataUrl(value: string | null | undefined, base: URL, signal: AbortSignal) {
    if (!value) return undefined;
    try {
      const result = await validatePublicUrl(new URL(value, base), signal, resolve);
      return result.url.href;
    } catch {
      signal.throwIfAborted();
      return undefined;
    }
  }

  async function fetchFresh(url: URL): Promise<OGData> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const signal = controller.signal;
    // linkpeek follows redirects and decodes the page; every hop it requests is validated here first.
    const fetchHop: typeof fetch = async (input, init) => {
      const hop = await validatePublicUrl(input instanceof Request ? input.url : String(input), signal, resolve);
      const response = await request(hop.url, hop.addresses, init);
      const type = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
      if (response.ok && !HTML_TYPES.has(type ?? '')) {
        void response.body?.cancel().catch(() => {});
        throw new OGRequestError('此链接未返回网页');
      }
      return response;
    };
    const fetchPage = async (): Promise<OGData> => {
      const metadata = await preview(url.href, {
        ...presets.quality,
        maxBytes: config.maxHtmlBytes,
        timeout: config.timeoutMs,
        maxRedirects: MAX_REDIRECTS,
        userAgent: 'Koharu-LinkPreview/1.0',
        headers: { Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' },
        signal,
        fetch: fetchHop,
      });
      if (REDIRECTS.has(metadata.statusCode)) throw new OGRequestError('网页重定向无效');
      if (metadata.statusCode < 200 || metadata.statusCode >= 300) {
        throw new OGRequestError(`网站暂时无法访问（${metadata.statusCode}）`);
      }
      const finalUrl = new URL(metadata.url);
      const [canonical, image, logo] = await Promise.all([
        safeMetadataUrl(metadata.canonicalUrl, finalUrl, signal),
        safeMetadataUrl(metadata.image, finalUrl, signal),
        safeMetadataUrl(metadata.favicon, finalUrl, signal),
      ]);
      return {
        originUrl: url.href,
        url: canonical ?? finalUrl.href,
        title: metadata.title?.slice(0, 300) || undefined,
        description: metadata.description?.slice(0, 1000) || undefined,
        image,
        logo,
      };
    };
    try {
      return await withAbort(fetchPage(), signal);
    } catch (error) {
      return {
        originUrl: url.href,
        url: url.href,
        error: signal.aborted ? '链接预览请求超时' : errorMessage(error),
      };
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }

  return async (input) => {
    let url: URL;
    try {
      url = parsePublicUrl(input);
    } catch (error) {
      return { originUrl: '', url: '', error: error instanceof OGRequestError ? error.message : '链接格式无效' };
    }
    const key = url.href;
    const entry = cache.get(key);
    if (entry) {
      cache.delete(key);
      if (entry.expiresAt > now()) {
        cache.set(key, entry);
        return { ...entry.data };
      }
    }
    const pending = inFlight.get(key);
    if (pending) return { ...(await pending) };
    if (inFlight.size >= config.maxConcurrent) {
      return { originUrl: key, url: key, error: '链接预览服务繁忙，请稍后重试' };
    }
    const task = fetchFresh(url);
    inFlight.set(key, task);
    try {
      const data = await task;
      if (config.maxCacheEntries > 0) {
        while (cache.size >= config.maxCacheEntries) {
          const oldest = cache.keys().next().value;
          if (oldest === undefined) break;
          cache.delete(oldest);
        }
        cache.set(key, { data, expiresAt: now() + (data.error ? config.failureTtlMs : config.successTtlMs) });
      }
      return { ...data };
    } finally {
      inFlight.delete(key);
    }
  };
}

export const fetchEditorOG = createEditorOGService();

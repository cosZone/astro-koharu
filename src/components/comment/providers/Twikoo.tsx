import { useEffect, useRef, useState } from 'react';
import { commentConfig } from '@/constants/site-config';
import { useTranslation } from '@/hooks/useTranslation';
import { getHtmlLang, getLocaleFromUrl } from '@/i18n/utils';
import themeStyles from '@/styles/components/twikoo.css?inline';

// Config is module-level static data parsed from YAML at build time - won't change at runtime
const config = commentConfig.twikoo;
// Twikoo's entry injects its stylesheet only once at module evaluation. Astro's ClientRouter
// replaces <head> on in-site navigation, so keep a reference and re-attach it when detached.
let baseStyles: HTMLStyleElement | null = null;

function TwikooSkeleton() {
  return (
    <div className="twikoo-skeleton animate-pulse space-y-4 px-4" aria-hidden="true">
      {/* Avatar + meta inputs row */}
      <div className="flex gap-3">
        <div className="size-10 shrink-0 rounded-full bg-muted" />
        <div className="flex flex-1 gap-2">
          <div className="h-10 flex-1 rounded bg-muted" />
          <div className="hidden h-10 flex-1 rounded bg-muted sm:block" />
          <div className="hidden h-10 flex-1 rounded bg-muted sm:block" />
        </div>
      </div>
      {/* Textarea */}
      <div className="h-[150px] rounded bg-muted" />
      {/* Action row */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <div className="size-6 rounded bg-muted" />
          <div className="size-6 rounded bg-muted" />
        </div>
        <div className="h-9 w-16 rounded bg-muted" />
      </div>
    </div>
  );
}

export default function Twikoo() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const container = containerRef.current;
    if (!config || !container) return;
    let active = true;

    const initTwikoo = async () => {
      setStatus('loading');
      // Clear container to avoid duplicate init (Twikoo has no destroy/update API)
      container.innerHTML = '';
      const locale = getLocaleFromUrl(window.location.pathname);
      try {
        // Dynamic import: twikoo is a browser-only bundle (~360KB) with no type definitions,
        // and accesses `document` at module load time — lazy loading is the cleanest approach.
        // The package's public entry injects its own stylesheet.
        const { init } = await import('twikoo');
        baseStyles ??= document.head.querySelector<HTMLStyleElement>('style[data-twikoo]');
        if (!container.isConnected) return;
        if (baseStyles && !baseStyles.isConnected) document.head.appendChild(baseStyles);
        const baseUrl = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
        await init({
          envId: config.envId,
          el: container,
          region: config.region,
          path: config.path ?? window.location.pathname,
          lang: config.lang ?? getHtmlLang(locale),
          // twikoo 2.x lazy-loads non-built-in locales from `${localeBaseUrl}/locales/<lang>.js`;
          // the shards are served by the twikoo-locales Vite plugin.
          localeBaseUrl: `${baseUrl}twikoo`,
        });
        if (active) setStatus('ready');
      } catch (error) {
        console.error('[Twikoo] Failed to initialize:', error);
        if (active) setStatus('error');
      }
    };

    void initTwikoo();
    return () => {
      active = false;
    };
  }, []);

  if (!config) return null;

  return (
    <>
      <style>{themeStyles}</style>
      <div className="px-4">
        {status === 'loading' && <TwikooSkeleton />}
        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-border p-6 text-center">
            <p className="text-muted-foreground text-sm">{t('comment.error')}</p>
            <button
              type="button"
              className="rounded-md bg-primary px-4 py-2 text-primary-foreground text-sm transition-opacity hover:opacity-90"
              onClick={() => window.location.reload()}
            >
              {t('comment.retry')}
            </button>
          </div>
        )}
        <div ref={containerRef} id="tcomment" className={status === 'ready' ? undefined : 'hidden'} />
      </div>
    </>
  );
}

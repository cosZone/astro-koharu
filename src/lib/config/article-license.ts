export interface ArticleLicenseConfig {
  name: string;
  url: string;
}

/** An omitted or disabled license section hides the footer notice. */
export function normalizeArticleLicenseConfig(raw: unknown): ArticleLicenseConfig | undefined {
  if (raw == null) return undefined;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('articleLicense must be an object.');
  }

  const { enabled, name, url } = raw as Record<string, unknown>;
  if (enabled !== undefined && typeof enabled !== 'boolean') {
    throw new Error('articleLicense.enabled must be a boolean.');
  }
  if (enabled === false) return undefined;
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('articleLicense.name must be a non-empty string.');
  }

  const parsedUrl = typeof url === 'string' ? URL.parse(url.trim()) : null;
  if (!parsedUrl || !['https:', 'http:'].includes(parsedUrl.protocol)) {
    throw new Error('articleLicense.url must be an absolute HTTP or HTTPS URL.');
  }

  return { name: name.trim(), url: parsedUrl.href };
}

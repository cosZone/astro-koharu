/**
 * Configuration Types for YAML-based site configuration
 *
 * These types match the structure of config/site.yaml
 */

// =============================================================================
// Site Basic Configuration
// =============================================================================

export interface SiteBasicConfig {
  title: string;
  alternate?: string;
  subtitle?: string;
  name: string;
  description?: string;
  avatar?: string;
  showLogo?: boolean;
  author?: string;
  url: string;
  startYear?: number;
  defaultOgImage?: string;
  keywords?: string[];
  /** 面包屑导航中首页的显示名称 @default '首页' */
  breadcrumbHome?: string;
  /** 时区配置 (IANA 格式) @default 'Asia/Shanghai' */
  timezone?: string;
  /** ICP filing number. Supports plain text or { text, link } format */
  icp?: string | { text: string; link?: string };
  /** Enable slug transliteration (converts CJK characters to pinyin/romaji) @default false */
  enableSlugTransliteration?: boolean;
}

// =============================================================================
// Featured Content
// =============================================================================

export interface FeaturedCategory {
  link: string;
  image: string;
  label?: string;
  description?: string;
}

export interface FeaturedSeriesLinks {
  github?: string;
  rss?: string;
  chrome?: string;
  docs?: string;
}

/**
 * Single featured series configuration
 */
export interface FeaturedSeriesItem {
  /** URL path for this series (e.g., 'weekly' → /weekly) */
  slug: string;
  /** Category name this series is based on */
  categoryName: string;
  /** Short label for sidebar/navigation */
  label?: string;
  /** Whether this series is enabled */
  enabled?: boolean;
  /** Full name for page title */
  fullName?: string;
  /** Series description (supports markdown) */
  description?: string;
  /** Cover image path */
  cover?: string;
  /** Navigation icon (Iconify format) */
  icon?: string;
  /** Whether to highlight latest post on home page */
  highlightOnHome?: boolean;
  /** Related links */
  links?: FeaturedSeriesLinks;
}

/**
 * @deprecated Use FeaturedSeriesItem instead
 */
export type FeaturedSeries = FeaturedSeriesItem;

/**
 * Runtime site configuration: {@link SiteBasicConfig} with `url` renamed to
 * `site` and featured content normalized.
 */
export type ResolvedSiteConfig = Omit<SiteBasicConfig, 'url'> & {
  site: string;
  featuredCategories?: FeaturedCategory[];
  featuredSeries: FeaturedSeriesItem[];
};

// =============================================================================
// Social Configuration
// =============================================================================

export interface SocialPlatform {
  url: string;
  icon: string;
  color: string;
  /** Preview the image at url on hover or keyboard focus. */
  qrPreview?: boolean;
}

export type SocialConfig = Record<string, SocialPlatform>;

// =============================================================================
// Friends Configuration
// =============================================================================

export interface FriendLink {
  site: string;
  url: string;
  owner: string;
  desc: string;
  image: string;
  color?: string;
  /** ID of a group defined in friends.groups. */
  group?: string;
}

export interface FriendGroup {
  id: string;
  title: string;
  description?: string;
}

export interface FriendsIntro {
  title: string;
  subtitle?: string;
  applyTitle?: string;
  applyDesc?: string;
  exampleYaml?: string;
}

export interface FriendsConfig {
  intro: FriendsIntro;
  groups?: FriendGroup[];
  data: FriendLink[];
}

// =============================================================================
// Announcements
// =============================================================================

export interface AnnouncementLink {
  url: string;
  text?: string;
  external?: boolean;
}

export interface AnnouncementConfig {
  id: string;
  title: string;
  content: string;
  type?: 'info' | 'warning' | 'success' | 'important';
  publishDate?: string;
  startDate?: string;
  endDate?: string;
  priority?: number;
  link?: AnnouncementLink;
  color?: string;
}

// =============================================================================
// Content Processing Configuration
// =============================================================================

/** Post card cover placement on list pages. */
export type PostCardImagePosition = 'alternating' | 'left' | 'right';

/**
 * Raw `content:` section of `config/site.yaml`. Every field is optional —
 * use {@link ResolvedContentConfig} for the value consumers see.
 */
export interface ContentConfig {
  addBlankTarget?: boolean;
  smoothScroll?: boolean;
  addHeadingLevel?: boolean;
  enhanceCodeBlock?: boolean;
  enableCodeCopy?: boolean;
  enableCodeFullscreen?: boolean;
  enableLinkEmbed?: boolean;
  enableTweetEmbed?: boolean;
  enableOGPreview?: boolean;
  enableCodePenEmbed?: boolean;
  previewCacheTime?: number;
  lazyLoadEmbeds?: boolean;
  postCardImagePosition?: PostCardImagePosition;
  // Shoka compatibility features
  enableShokaContainers?: boolean;
  enableShokaAttrs?: boolean;
  enableShokaEffects?: boolean;
  enableShokaSpoiler?: boolean;
  enableShokaRuby?: boolean;
  enableShokaHexoTags?: boolean;
  enableMath?: boolean;
  enableCodeMeta?: boolean;
  enableQuiz?: boolean;
  enableEncryptedBlock?: boolean;
}

/** Content config after defaults are applied — no optional fields. */
export type ResolvedContentConfig = Required<ContentConfig>;

// =============================================================================
// Motion
// =============================================================================

/** Site-wide motion intensity; visitors can override it in the Settings Center. */
export type MotionLevel = 'lively' | 'subtle' | 'reduced';

/**
 * Raw `motion:` section of `config/site.yaml`. Every field is optional —
 * use {@link ResolvedMotionConfig} for the value consumers see.
 */
export interface MotionConfig {
  /** Default level for visitors who have not picked one. */
  level?: MotionLevel;
  /** Falling sakura petals over page covers; only runs at the `lively` level. */
  heroPetals?: boolean;
  /** Petal burst where interactive elements are clicked; only runs at the `lively` level. */
  clickBurst?: boolean;
}

/** Motion config after defaults are applied — no optional fields. */
export type ResolvedMotionConfig = Required<MotionConfig>;

// =============================================================================
// Navigation
// =============================================================================

export interface RouterItem {
  name?: string;
  /** Translation key for locale-aware name (e.g., 'nav.home'). Falls back to `name` if absent. */
  nameKey?: string;
  path?: string;
  icon?: string;
  /** Build-time feature placeholder. The item is replaced or removed before rendering. */
  feature?: 'moments';
  /** Keep this link on its canonical path instead of adding a locale prefix. */
  localeIndependent?: boolean;
  /** External link: used as-is, opened in a new tab, and never marked as the current page. */
  external?: boolean;
  children?: RouterItem[];
}

// =============================================================================
// Moments Archive
// =============================================================================

export interface MomentsChannelConfig {
  /** Stable suite channel UUID used to match the public channel response. */
  id: string;
  /** Stable public URL segment. Falls back to Telegram username, then the suite UUID. */
  slug?: string;
  /** Blog-only display title override. */
  title?: string;
  /** Prefer this channel on the global moments index. At most one channel may be primary. */
  primary?: boolean;
  /** Hide this channel from every public moments surface without stopping suite collection. */
  hidden?: boolean;
  /** Channel-specific Open Graph image. */
  ogImage?: string;
  /** Explicit legacy URL segments that redirect to the canonical channel slug. */
  aliases?: string[];
}

export interface MomentsConfig {
  /** Opt-in switch. Defaults to false. */
  enabled?: boolean;
  /** Canonical route prefix without leading/trailing slashes. Defaults to `moments`. */
  path?: string;
  /** Page and navigation title. Defaults to `碎碎念`. */
  title?: string;
  /** Page and feed description. */
  description?: string;
  /** Global moments Open Graph image. */
  ogImage?: string;
  /** Explicit legacy route prefixes that redirect to `path`. */
  pathAliases?: string[];
  /** Optional channel overrides. Unconfigured public channels are appended. */
  channels?: MomentsChannelConfig[];
}

// =============================================================================
// Comment Configuration
// =============================================================================

export type CommentProvider = 'remark42' | 'giscus' | 'waline' | 'twikoo' | 'none';

export interface Remark42Config {
  host: string;
  siteId: string;
}

export type GiscusBooleanString = '0' | '1';
export interface GiscusConfig {
  repo: `${string}/${string}`; // owner/repo format
  repoId: string;
  category?: string;
  categoryId?: string;
  mapping?: 'url' | 'title' | 'og:title' | 'specific' | 'number' | 'pathname';
  term?: string; // Used when mapping is 'specific' or 'number'
  strict?: GiscusBooleanString;
  reactionsEnabled?: GiscusBooleanString;
  emitMetadata?: GiscusBooleanString;
  inputPosition?: 'top' | 'bottom';
  lang?: string;
  host?: string; // Custom giscus host (for self-hosted)
  theme?: string;
  loading?: 'lazy' | 'eager';
}

export type WalineMeta = 'nick' | 'mail' | 'link';
export type WalineLoginStatus = 'enable' | 'disable' | 'force';
export type WalineCommentSorting = 'latest' | 'oldest' | 'hottest';
export type WalineEmojiPresets = `//${string}` | `http://${string}` | `https://${string}`;

export interface WalineEmojiInfo {
  /**
   * Emoji 名称
   * Emoji name show on tab
   */
  name: string;
  /**
   * 所在文件夹链接
   * Current folder link
   */
  folder?: string;
  /**
   * Emoji 通用路径前缀
   * Common prefix of Emoji icons
   */
  prefix?: string;
  /**
   * Emoji 图片的类型,会作为文件扩展名使用
   * Type of Emoji icons, will be regarded as file extension
   */
  type?: string;
  /**
   * 选项卡显示的 Emoji 图标
   * Emoji icon show on tab
   */
  icon: string;
  /**
   * Emoji 图片列表
   * Emoji image list
   */
  items: string[];
}

export interface WalineConfig {
  /**
   * Waline 服务端地址 (必填)
   * Waline server address (required)
   */
  serverURL: string;

  /**
   * 显示语言
   * Display language
   * @default 'zh-CN'
   */
  lang?: string;

  /**
   * 暗黑模式适配
   * Darkmode support
   * @default 'html.dark'
   */
  dark?: string | boolean;

  /**
   * 评论者相关属性
   * Reviewer attributes
   * @default ['nick', 'mail', 'link']
   */
  meta?: WalineMeta[];

  /**
   * 必填项
   * Required fields
   * @default []
   */
  requiredMeta?: WalineMeta[];

  /**
   * 登录模式
   * Login mode status
   * @default 'enable'
   */
  login?: WalineLoginStatus;

  /**
   * 评论字数限制
   * Comment word limit (0 = no limit)
   * @default 0
   */
  wordLimit?: number | [number, number];

  /**
   * 评论列表分页，每页条数
   * Number of pages per page
   * @default 10
   */
  pageSize?: number;

  /**
   * 图片上传功能
   * Image upload feature
   * @default false
   */
  imageUploader?: boolean;

  /**
   * 代码高亮
   * Code highlighting
   * @default true
   */
  highlighter?: boolean;

  /**
   * LaTeX 渲染
   * LaTeX rendering
   * @default false
   */
  texRenderer?: boolean;

  /**
   * 搜索功能
   * Search feature
   * @default false
   */
  search?: boolean;

  /**
   * 文章反应
   * Article reaction
   * @default false
   */
  reaction?: boolean | string[];

  /**
   * reCAPTCHA v3 Key
   * reCAPTCHA v3 client key
   */
  recaptchaV3Key?: string;

  /**
   * Cloudflare Turnstile Key
   * Turnstile client key
   */
  turnstileKey?: string;

  /**
   * 表情包配置
   * Emoji configuration
   * @default ['//unpkg.com/@waline/emojis@1.2.0/weibo']
   */
  emoji?: (WalineEmojiInfo | WalineEmojiPresets)[] | boolean;

  /**
   * 评论列表排序方式
   * Sorting method for comment list
   * @default 'latest'
   */
  commentSorting?: WalineCommentSorting;

  /**
   * 是否在页脚隐藏版权信息
   * Whether hide copyright in footer
   * @default false
   */
  noCopyright?: boolean;

  /**
   * 评论数统计
   * Comment count support
   * @default true
   */
  comment?: string | boolean;

  /**
   * 页面访问量统计
   * Pageview count support
   * @default true
   */
  pageview?: string | boolean;

  /**
   * 自定义语言显示
   * Custom display language
   */
  locale?: Record<string, string>;
}

export interface TwikooConfig {
  /**
   * Twikoo 环境 ID (腾讯云) 或 Vercel 环境地址 (必填)
   * Twikoo environment ID (Tencent Cloud) or Vercel environment address (required)
   */
  envId: string;

  /**
   * 环境地域，默认为 ap-shanghai
   * Environment region, default is ap-shanghai
   * 腾讯云环境填 ap-shanghai 或 ap-guangzhou；Vercel 环境不填
   * For Tencent Cloud, fill in ap-shanghai or ap-guangzhou; for Vercel, leave blank
   */
  region?: string;

  /**
   * 用于区分不同文章的自定义 js 路径
   * Custom js path to distinguish different articles
   * 如果您的文章路径不是 location.pathname，需传此参数
   * If your article path is not location.pathname, you need to pass this parameter
   */
  path?: string;

  /**
   * 用于手动设定评论区语言
   * Manually set comment area language
   */
  lang?: string;
}

export interface CommentConfig {
  provider?: CommentProvider;
  remark42?: Remark42Config;
  giscus?: GiscusConfig;
  waline?: WalineConfig;
  twikoo?: TwikooConfig;
}

// =============================================================================
// Analytics Configuration
// =============================================================================

export interface UmamiConfig {
  enabled: boolean;
  id: string;
  endpoint: string;
  statistics_display?: {
    /** Umami share link token (read-only, safe to expose on client) */
    token: string;
    article_page_views: boolean;
    footer_site_stats: boolean;
  };
}

export interface AnalyticsConfig {
  umami?: UmamiConfig;
}

// =============================================================================
// SEO Configuration
// =============================================================================

export interface RobotsPolicyItem {
  userAgent: string;
  allow?: string | string[];
  disallow?: string | string[];
  crawlDelay?: number;
}

export interface RobotsConfig {
  policy?: RobotsPolicyItem[];
  host?: boolean;
}

export interface SeoConfig {
  robots?: RobotsConfig;
}

// =============================================================================
// Christmas/Seasonal Features
// =============================================================================

export interface ChristmasFeatures {
  snowfall: boolean;
  christmasColorScheme: boolean;
  christmasCoverDecoration: boolean;
  christmasHat: boolean;
  readingTimeSnow: boolean;
}

export interface SnowfallConfig {
  speed: number;
  intensity: number;
  mobileIntensity: number;
  maxLayers: number;
  maxIterations: number;
  mobileMaxLayers: number;
  mobileMaxIterations: number;
}

export interface ChristmasConfig {
  enabled: boolean;
  features: ChristmasFeatures;
  snowfall: SnowfallConfig;
}

// =============================================================================
// Dev Tools Configuration (Dev Only - Local Editor Integration)
// =============================================================================

/**
 * Configuration for a single editor
 */
export interface EditorConfig {
  /** Unique identifier for the editor */
  id: string;
  /** Display name */
  name: string;
  /** Iconify icon identifier (e.g., 'devicon-plain:vscode') */
  icon: string;
  /** URL template with placeholder: {path} for file absolute path */
  urlTemplate: string;
}

/**
 * Development tools configuration from site.yaml
 */
export interface DevConfig {
  /** Absolute path to the local project directory */
  localProjectPath: string;
  /** Relative path from project root to content directory (default: 'src/content/blog') */
  contentRelativePath: string;
  /** List of configured editors */
  editors: EditorConfig[];
}

// =============================================================================
// BGM (Background Music) Configuration
// =============================================================================

export interface BgmAudioGroup {
  title?: string;
  list: string[];
}

export interface BgmConfig {
  enabled?: boolean;
  /** Meting API endpoint URL. Defaults to 'https://163.hyc.moe/' */
  metingApi?: string;
  audio?: BgmAudioGroup[];
}

// =============================================================================
// Bangumi (Media Tracking) Configuration
// =============================================================================

export interface BangumiConfig {
  /** Bangumi username or numeric ID */
  userId: string;
  /** Navigation display name, defaults to i18n key 'nav.bangumi' */
  label?: string;
  /** Navigation icon (Iconify format), defaults to 'ri:bilibili-fill' */
  icon?: string;
}

// =============================================================================
// i18n Configuration
// =============================================================================

export interface LocaleConfig {
  /** Locale code (BCP 47 short format, e.g., 'zh', 'en', 'ja') */
  code: string;
  /** Display label for the locale (e.g., '中文', 'English') */
  label?: string;
  /** Whether this locale is active. Defaults to true. Set false to keep content but hide locale from routing/UI. */
  enabled?: boolean;
}

export interface I18nConfig {
  /** Default locale code */
  defaultLocale: string;
  /** List of supported locales */
  locales: LocaleConfig[];
}

/** Public writing room and its preview page. Disabled unless explicitly enabled. */
export interface WritingRoomConfig {
  enabled?: boolean;
}

// =============================================================================
// Root Configuration Type
// =============================================================================

export interface SiteYamlConfig {
  site: SiteBasicConfig;
  featuredCategories?: FeaturedCategory[];
  /** Featured series configuration - supports array (multiple series) or single object (legacy) */
  featuredSeries?: FeaturedSeriesItem[] | FeaturedSeriesItem;
  social?: SocialConfig;
  friends?: FriendsConfig;
  announcements?: AnnouncementConfig[];
  defaultCoverList?: string[];
  content?: ContentConfig;
  /** Motion intensity default and decorative sakura effects. */
  motion?: MotionConfig;
  /** Optional dynamic moments archive backed by koharu-suite. */
  moments?: MomentsConfig;
  /** Optional public Markdown writing room. */
  editor?: WritingRoomConfig;
  /** Post marks dictionary (落款); validated by normalizeColophonConfig. */
  colophon?: unknown;
  /** Markdown copy / download / open-in-writing-room actions on post pages. */
  postActions?: unknown;
  articleLicense?: unknown;
  navigation?: RouterItem[];
  comment?: CommentConfig;
  analytics?: AnalyticsConfig;
  /** SEO configuration for robots.txt and meta tags */
  seo?: SeoConfig;
  categoryMap?: Record<string, string>; // TODO: i18n, now use eg: { '随笔': 'life' }
  /** Background music player configuration */
  bgm?: BgmConfig;
  /** Bangumi media tracking page — comment out to disable */
  bangumi?: BangumiConfig;
  christmas?: ChristmasConfig;
  /** Development tools configuration (dev only) */
  dev?: DevConfig;
  /** Internationalization configuration */
  i18n?: I18nConfig;
}

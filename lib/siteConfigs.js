// Single source of truth for which sites are supported and which CSS selectors
// identify their distraction elements (Stories/Reels/Shorts/Trending shelves).
// content.js keeps its own literal copy of this data in sync (see content.js) since
// it can't import this module (dynamically-registered content scripts must be
// classic scripts, not ES modules).
export const DEFAULT_SITE_CONFIGS = {
  facebook: {
    enabled: true,
    label: "Facebook",
    domains: ["facebook.com"],
    selectors: [
      "*[aria-label='stories tray']",
      "*[aria-label='Reels']",
      "*[aria-label*='Reel']",
      "*[data-pagelet='Stories']",
      "*[data-pagelet='Reels']",
      "li:has(a[href*='/reel/'])",
      "a[href*='/reel/']",
      "div:has(> div > a[href*='/reel/'])"
    ],
  },
  youtube: {
    enabled: true,
    label: "YouTube",
    domains: ["youtube.com"],
    selectors: [
      "ytd-rich-shelf-renderer[is-shorts]",
      "ytd-reel-shelf-renderer",
      'ytd-guide-entry-renderer:has(a[title="Shorts"])',
      'ytd-mini-guide-entry-renderer:has(a[title="Shorts"])',
      "*[aria-label='Shorts']",
      "*[title='Shorts']",
    ],
  },
  instagram: {
    // Lower confidence than the other sites — verify against the live DOM and
    // adjust if Reels/Explore reappear after an Instagram markup change.
    enabled: true,
    label: "Instagram",
    domains: ["instagram.com"],
    selectors: [
      'div[role="button"][aria-label*="Reels"]',
      'a[href="/explore/"]',
      'a[href*="/reels/"]',
    ],
  },
  xTwitter: {
    enabled: true,
    label: "X / Twitter",
    domains: ["x.com", "twitter.com"],
    selectors: ['[data-testid="trends"]', '[aria-label$="Trending now"]'],
  },
};

// Classic (non-module) script — dynamically-registered content scripts can't use
// type: "module". Runs at document_start (see lib/contentScriptSync.js) so the hiding
// <style> tag can be injected before first paint, avoiding a flash of the elements
// we're about to remove.
if (chrome.runtime?.id) {
  // keep in sync with lib/siteConfigs.js (selectors + domains only; content.js doesn't
  // need `enabled`/`label` since dynamic registration already gates which domains run)
  const SITE_CONFIGS = {
    facebook: {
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
      domains: ["instagram.com"],
      selectors: [
        'div[role="button"][aria-label*="Reels"]',
        'a[href="/explore/"]',
        'a[href*="/reels/"]',
      ],
    },
    xTwitter: {
      domains: ["x.com", "twitter.com"],
      selectors: ['[data-testid="trends"]', '[aria-label$="Trending now"]'],
    },
  };

  const STYLE_ID = "social-focus-style";

  function matchSiteConfig(hostname) {
    const host = hostname.replace(/^www\./, "");
    for (const [key, site] of Object.entries(SITE_CONFIGS)) {
      if (site.domains.some((d) => host === d || host.endsWith("." + d))) {
        return { key, ...site };
      }
    }
    return null;
  }

  const site = matchSiteConfig(location.hostname);

  if (site) {
    function ensureStyleInjected() {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = site.selectors
        .map((selector) => `${selector} { display: none !important; }`)
        .join("\n");
      (document.head || document.documentElement).appendChild(style);
    }

    function removeMatches() {
      const removedBySelector = new Map();
      for (const selector of site.selectors) {
        let els;
        try {
          els = document.querySelectorAll(selector);
        } catch {
          continue;
        }
        if (els.length) {
          els.forEach((el) => el.remove());
          removedBySelector.set(selector, els.length);
        }
      }
      if (removedBySelector.size) logHidden(removedBySelector);
    }

    async function logHidden(removedBySelector) {
      if (!chrome.runtime?.id) return;
      const { hiddenCount = 0, hiddenLog = [] } = await chrome.storage.local.get([
        "hiddenCount",
        "hiddenLog",
      ]);

      let addedCount = 0;
      const newEntries = [];
      for (const [selector, count] of removedBySelector) {
        addedCount += count;
        newEntries.push({
          timestamp: Date.now(),
          domain: location.hostname,
          site: site.key,
          selector,
          count,
        });
      }

      const updatedLog = [...newEntries, ...hiddenLog].slice(0, 50);
      await chrome.storage.local.set({
        hiddenCount: hiddenCount + addedCount,
        hiddenLog: updatedLog,
      });
    }

    function applyHiding() {
      if (!chrome.runtime?.id) return;
      ensureStyleInjected();
      removeMatches();
    }

    function debounce(fn, delayMs) {
      let timer;
      return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delayMs);
      };
    }

    const debouncedApply = debounce(applyHiding, 500);

    applyHiding();
    document.addEventListener("DOMContentLoaded", applyHiding);
    window.addEventListener("load", applyHiding);
    window.addEventListener("scroll", debouncedApply, { passive: true });

    new MutationObserver(debouncedApply).observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }
}

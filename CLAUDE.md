# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Social Focus is a Manifest V3 Chrome extension that hides Stories/Reels/Shorts/Trending
modules on Facebook, YouTube, Instagram, and X/Twitter via local CSS/DOM rules only —
no build step, no bundler, no external requests, no tracking. Plain JS files loaded
directly by the manifest/content-script registration.

## Development

There is no build/lint/test tooling in this repo (no `package.json`, no bundler). To
develop and test:

1. Open `chrome://extensions`, enable Developer Mode, "Load unpacked" → this directory.
2. After editing `background.js` or `lib/*.js`, click the extension's reload button on
   `chrome://extensions`.
3. After editing `content.js`, a full reload of the extension is also required (it's
   registered dynamically, not statically in the manifest — see below), then reload
   the target site's tab.
4. Verify by visiting facebook.com/youtube.com/instagram.com/x.com and checking that
   Stories/Reels/Shorts/Trending elements are hidden, then check the popup's "Focus
   Log" to confirm hidden-element counts are being recorded.

## Architecture

**Dynamic content script registration, not static.** `manifest.json` declares no
`content_scripts` entry. Instead, `background.js` (an ES module service worker) calls
`syncContentScripts()` (`lib/contentScriptSync.js`) on install/startup/storage-change,
which reads `siteConfigs` from `chrome.storage.local` and uses
`chrome.scripting.registerContentScripts`/`unregisterContentScripts` to register
`content.js` only for domains the user has enabled. This is how per-site toggles in the
popup take effect without needing a static, always-matching content script.

**Two copies of site config, kept in sync manually.** `lib/siteConfigs.js` is the
canonical `DEFAULT_SITE_CONFIGS` (domains, CSS selectors, `enabled`, `label`) used by
`background.js`/`popup.js`. `content.js` has its own literal copy of the domains and
selectors (without `enabled`/`label`) because dynamically-registered content scripts
must be classic scripts, not ES modules, and therefore can't `import` the shared file.
**When adding/editing a site or selector, update both files.**

**`content.js` mechanics** (runs at `document_start` to avoid a flash of unhidden
content): injects a `<style>` tag with `display: none !important` rules for the site's
selectors, then also actively removes matching elements from the DOM. It reapplies on
`DOMContentLoaded`, `load`, debounced `scroll`, and via a `MutationObserver` on the
whole document (since these sites are SPAs that inject content dynamically). Every
removal batch is logged to `chrome.storage.local` (`hiddenCount`, `hiddenLog`, capped
at 50 entries) for the popup's "Focus Log".

**Storage as the source of truth / event bus.** There's no message passing between
popup/background/content scripts. All coordination goes through
`chrome.storage.local` (`siteConfigs`, `hiddenCount`, `hiddenLog`) plus
`chrome.storage.onChanged` listeners in `background.js` and `popup.js` — e.g. toggling
a site checkbox in the popup writes `siteConfigs`, which `background.js` observes and
reacts to by re-syncing registered content scripts.

**`popup.js`** renders two independent UI sections purely from storage reads/writes:
the per-site enable checkboxes (with a `<details>` listing friendly module names for
that site's selectors, e.g. "Stories"/"Reels"/"Shorts"/"Trending") and the focus log
(hidden count + recent removal entries, each showing a friendly name rather than the
raw selector). `popup.js` maps raw CSS selectors to these names via its own
`FRIENDLY_NAMES` lookup table plus a keyword-based `getFriendlyName()` fallback — a
**third** place (alongside `lib/siteConfigs.js` and `content.js`) that needs a new
entry when a selector is added, or new selectors will just show as "Hidden Element".

## Adding a new supported site

1. Add an entry to `DEFAULT_SITE_CONFIGS` in `lib/siteConfigs.js` (domains, selectors,
   `enabled: true`, `label`).
2. Add the matching entry (domains + selectors only) to `SITE_CONFIGS` in `content.js`.
3. Add the site's host permission pattern to `host_permissions` in `manifest.json`.
4. Add each new selector to `FRIENDLY_NAMES` in `popup.js` (or confirm
   `getFriendlyName()`'s keyword fallback maps it sensibly) so the popup shows a real
   module name instead of "Hidden Element".

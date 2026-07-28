# Social Focus

A Manifest V3 Chrome extension that hides Stories, Reels, Shorts, and Trending/Explore
modules on Facebook, YouTube, Instagram, and X/Twitter to reduce distraction. No AI, no
tracking, purely local CSS/DOM rules — no build step, no bundler, no external requests.

## Features

- Hides distracting modules on Facebook, YouTube, Instagram, and X/Twitter.
- Per-site enable/disable toggles in the popup.
- A "Focus Log" showing how many elements have been hidden and recent removal events.

## Installation (unpacked)

1. Open `chrome://extensions`.
2. Enable **Developer Mode**.
3. Click **Load unpacked** and select this directory.

## Usage

Click the extension icon to open the popup:

- **Focus Sites** — toggle which sites the hiding rules are active on. Expand
  "Selectors" under a site to see exactly which CSS selectors it targets.
- **Focus Log** — shows a running count of hidden elements and a log of recent
  removals (timestamp, domain, selector, count). Use **Clear Log** to reset it.

## Development

There is no build/lint/test tooling in this repo (no `package.json`, no bundler).

1. Load the extension unpacked as described above.
2. After editing `background.js` or `lib/*.js`, click the extension's reload button on
   `chrome://extensions`.
3. After editing `content.js`, a full reload of the extension is also required (it's
   registered dynamically, not statically in the manifest), then reload the target
   site's tab.
4. Verify by visiting facebook.com, youtube.com, instagram.com, or x.com and checking
   that Stories/Reels/Shorts/Trending elements are hidden, then check the popup's
   "Focus Log" to confirm hidden-element counts are being recorded.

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
When adding or editing a site or selector, update both files.

**`content.js` mechanics** (runs at `document_start` to avoid a flash of unhidden
content): injects a `<style>` tag with `display: none !important` rules for the site's
selectors, then also actively removes matching elements from the DOM. It reapplies on
`DOMContentLoaded`, `load`, debounced `scroll`, and via a `MutationObserver` on the
whole document (since these sites are SPAs that inject content dynamically). Every
removal batch is logged to `chrome.storage.local` (`hiddenCount`, `hiddenLog`, capped
at 50 entries) for the popup's "Focus Log".

**Storage as the source of truth / event bus.** There's no message passing between
popup/background/content scripts. All coordination goes through `chrome.storage.local`
(`siteConfigs`, `hiddenCount`, `hiddenLog`) plus `chrome.storage.onChanged` listeners
in `background.js` and `popup.js` — e.g. toggling a site checkbox in the popup writes
`siteConfigs`, which `background.js` observes and reacts to by re-syncing registered
content scripts.

## Adding a new supported site

1. Add an entry to `DEFAULT_SITE_CONFIGS` in `lib/siteConfigs.js` (domains, selectors,
   `enabled: true`, `label`).
2. Add the matching entry (domains + selectors only) to `SITE_CONFIGS` in `content.js`.
3. Add the site's host permission pattern to `host_permissions` in `manifest.json`.

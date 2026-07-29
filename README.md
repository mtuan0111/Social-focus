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
  "Modules hidden" under a site to see friendly module names (e.g. "Stories",
  "Reels", "Shorts", "Trending") for what it targets.
- **Focus Log** — shows a running count of hidden elements and a log of recent
  removals (timestamp, domain, friendly module name, count). Use **Clear Log** to
  reset it.

## Privacy Policy

*Last updated: 2026-07-29*

**Summary: This extension does not collect, transmit, or sell your data to us or any third party. It makes no network requests at all. Everything it stores stays in your browser's local storage, and none of it is page text or content you've read.**

### What data is processed, and where

- **No page text is ever read.** Unlike a content-classification tool, this extension never inspects the text/content of what you're reading. It only matches a fixed, hardcoded list of CSS selectors (things like `aria-label`, `data-testid`, and tag names authored in the extension's own source code) against the page's structure, on the small set of sites you've enabled, entirely inside your browser.
- **No AI, no cloud calls, no fallback.** There is no LLM, no classification step, and no external API of any kind involved — the extension makes zero network requests. Matching and removal happen synchronously in the page via plain DOM APIs.
- We (the extension's developer) do not run any server. There is no analytics, telemetry, crash reporting, or tracking of any kind built into the extension, and no data is ever sent to us or anyone else.

### What's stored, and where

Everything the extension keeps is stored in `chrome.storage.local` — your browser's local storage for this extension, on your device only:

- **Your settings**: which of the 4 supported sites (Facebook, YouTube, Instagram, X/Twitter) are enabled (`siteConfigs`). The CSS selectors themselves live in source code, not storage, and aren't user-editable.
- **Focus Log**: a running count of elements hidden (`hiddenCount`) and a capped (50-entry) log of recent removals (`hiddenLog`) — each entry is just a timestamp, the domain, which built-in selector matched, and how many elements it matched. No page text, titles, images, or other content is ever captured — only this structural metadata.

None of this storage is synced to any account or server — it lives only in your local Chrome profile and is deleted if you remove the extension.

### Permissions this extension requests, and why

- **`storage`**: to save your site toggles and the Focus Log locally, as described above.
- **`scripting`**: to inject the hiding script only into the specific sites listed below, and only while they're enabled.
- **Host permissions on `facebook.com`, `youtube.com`, `instagram.com`, `x.com`, and `twitter.com` only** (not `<all_urls>`): the site list is fixed rather than user-extensible, so permissions are scoped to exactly those 5 domains and nothing else.

There is no `activeTab` permission — there's no "add current tab" feature, since the site list isn't user-editable.

### Your choices

- You control which of the 4 supported sites the hiding rules run on via the popup's toggles.
- You can clear the Focus Log at any time from the popup.
- Uninstalling the extension removes all locally stored data along with it.

### Changes to this policy

If the data this extension processes or stores changes in a future version, this section will be updated to reflect it — check the "Last updated" date above.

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

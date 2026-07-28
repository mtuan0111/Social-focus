// content.js is never statically declared in manifest.json. Instead it's registered
// dynamically for whatever sites are currently enabled in siteConfigs, so the filter
// only runs where the user has opted in.
const CONTENT_SCRIPT_ID = "social-focus-hider";

let syncPromise = null;

export function syncContentScripts() {
  if (syncPromise) {
    syncPromise = syncPromise.then(doSync);
  } else {
    syncPromise = doSync().finally(() => { syncPromise = null; });
  }
  return syncPromise;
}

function toMatchPattern(domain) {
  return `*://*.${domain}/*`;
}

async function doSync() {
  const { siteConfigs = {} } = await chrome.storage.local.get(["siteConfigs"]);

  const matches = Object.values(siteConfigs)
    .filter((site) => site.enabled)
    .flatMap((site) => site.domains.map(toMatchPattern));

  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [CONTENT_SCRIPT_ID] });
  if (existing.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
  }

  if (matches.length === 0) return;

  await chrome.scripting.registerContentScripts([{
    id: CONTENT_SCRIPT_ID,
    matches,
    js: ["content.js"],
    runAt: "document_start",
  }]);
}

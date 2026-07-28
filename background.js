import { DEFAULT_SITE_CONFIGS } from "./lib/siteConfigs.js";
import { syncContentScripts } from "./lib/contentScriptSync.js";

chrome.runtime.onInstalled.addListener(async () => {
  const { siteConfigs } = await chrome.storage.local.get(["siteConfigs"]);
  if (siteConfigs === undefined) {
    await chrome.storage.local.set({ siteConfigs: DEFAULT_SITE_CONFIGS });
  }
  syncContentScripts();
});

chrome.runtime.onStartup.addListener(() => {
  syncContentScripts();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.siteConfigs) {
    syncContentScripts();
  }
});

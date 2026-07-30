import { DEFAULT_SITE_CONFIGS } from "./lib/siteConfigs.js";
import { syncContentScripts } from "./lib/contentScriptSync.js";

function setupAlarm() {
  chrome.alarms.create("focusScheduleCheck", { periodInMinutes: 1 });
}

chrome.runtime.onInstalled.addListener(async () => {
  const { siteConfigs } = await chrome.storage.local.get(["siteConfigs"]);
  if (siteConfigs === undefined) {
    await chrome.storage.local.set({ siteConfigs: DEFAULT_SITE_CONFIGS });
  }
  syncContentScripts();
  setupAlarm();
});

chrome.runtime.onStartup.addListener(() => {
  syncContentScripts();
  setupAlarm();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.siteConfigs || changes.extensionEnabled || changes.focusSchedule)) {
    syncContentScripts();
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "focusScheduleCheck") {
    syncContentScripts();
  }
});

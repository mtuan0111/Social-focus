// content.js is never statically declared in manifest.json. Instead it's registered
// dynamically for whatever sites are currently enabled in siteConfigs, so the filter
// only runs where the user has opted in.
const CONTENT_SCRIPT_ID = "social-focus-hider";

let syncPromise = null;
let lastRegisteredMatches = null;

export function syncContentScripts() {
  if (syncPromise) {
    syncPromise = syncPromise.then(doSync);
  } else {
    syncPromise = doSync().finally(() => { syncPromise = null; });
  }
  return syncPromise;
}

function toMatchPattern(domain) {
  return [`*://*.${domain}/*`, `*://${domain}/*`];
}

function isScheduleActive(focusSchedule) {
  if (!focusSchedule || !focusSchedule.enabled) return true;
  if (!focusSchedule.schedules || focusSchedule.schedules.length === 0) return true;
  
  const now = new Date();
  const currentDay = now.getDay();
  const currentMins = now.getHours() * 60 + now.getMinutes();

  for (const sched of focusSchedule.schedules) {
    const [startHour, startMin] = sched.startTime.split(':').map(Number);
    const [endHour, endMin] = sched.endTime.split(':').map(Number);
    
    const startMins = startHour * 60 + startMin;
    const endMins = endHour * 60 + endMin;

    if (startMins <= endMins) {
      if (sched.days.includes(currentDay) && currentMins >= startMins && currentMins < endMins) {
        return true;
      }
    } else {
      const prevDay = (currentDay + 6) % 7;
      const activeFromToday = sched.days.includes(currentDay) && currentMins >= startMins;
      const activeFromYesterday = sched.days.includes(prevDay) && currentMins < endMins;
      if (activeFromToday || activeFromYesterday) {
        return true;
      }
    }
  }
  
  return false;
}

async function doSync() {
  const { siteConfigs = {}, extensionEnabled = true, focusSchedule = { enabled: false } } = await chrome.storage.local.get(["siteConfigs", "extensionEnabled", "focusSchedule"]);

  let isActive = extensionEnabled !== false;
  if (isActive && focusSchedule.enabled) {
    isActive = isScheduleActive(focusSchedule);
  }

  const matches = isActive ? Object.values(siteConfigs)
    .filter((site) => site.enabled)
    .flatMap((site) => site.domains.flatMap(toMatchPattern)) : [];

  const matchesJson = JSON.stringify(matches.sort());
  if (lastRegisteredMatches === matchesJson) {
    return;
  }
  lastRegisteredMatches = matchesJson;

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

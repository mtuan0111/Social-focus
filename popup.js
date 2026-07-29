const FRIENDLY_NAMES = {
  "*[aria-label='stories tray']": "Stories",
  "*[aria-label='Reels']": "Reels",
  "*[data-pagelet='Stories']": "Stories",
  "li:has(a[href*='/reel/'])": "Reels",
  "a[href*='/reel/']": "Reels",
  "ytd-rich-shelf-renderer[is-shorts]": "Shorts",
  "ytd-reel-shelf-renderer": "Shorts",
  'ytd-guide-entry-renderer:has(a[title="Shorts"])': "Shorts",
  'ytd-mini-guide-entry-renderer:has(a[title="Shorts"])': "Shorts",
  "*[aria-label='Shorts']": "Shorts",
  "*[title='Shorts']": "Shorts",
  'div[role="button"][aria-label*="Reels"]': "Reels",
  'a[href="/explore/"]': "Explore",
  'a[href*="/reels/"]': "Reels",
  '[data-testid="trends"]': "Trends",
  '[aria-label$="Trending now"]': "Trending"
};

function getFriendlyName(selector) {
  if (FRIENDLY_NAMES[selector]) return FRIENDLY_NAMES[selector];
  const s = selector.toLowerCase();
  if (s.includes('stor')) return 'Stories';
  if (s.includes('short') || selector.includes('ytd')) return 'Shorts';
  if (s.includes('reel')) return 'Reels';
  if (s.includes('trend') || s.includes('explore')) return 'Trending';
  return 'Hidden Element';
}

function renderSiteList(siteConfigs) {
  const container = document.getElementById("siteList");
  container.textContent = "";

  for (const [key, site] of Object.entries(siteConfigs)) {
    const row = document.createElement("div");
    row.className = "site-row";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = !!site.enabled;
    checkbox.addEventListener("change", async () => {
      const { siteConfigs: current = {} } = await chrome.storage.local.get(["siteConfigs"]);
      current[key].enabled = checkbox.checked;
      await chrome.storage.local.set({ siteConfigs: current });
    });
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(site.label));
    row.appendChild(label);

    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Modules hidden";
    details.appendChild(summary);
    const ul = document.createElement("ul");
    
    // Get unique friendly names for this site's selectors
    const moduleNames = [...new Set(site.selectors.map(getFriendlyName))];
    
    for (const name of moduleNames) {
      const li = document.createElement("li");
      li.textContent = name;
      ul.appendChild(li);
    }
    details.appendChild(ul);
    row.appendChild(details);

    container.appendChild(row);
  }
}

async function initSiteToggles() {
  const { siteConfigs = {} } = await chrome.storage.local.get(["siteConfigs"]);
  renderSiteList(siteConfigs);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.siteConfigs) {
      renderSiteList(changes.siteConfigs.newValue || {});
    }
  });
}

function renderFocusLog(hiddenCount, hiddenLog) {
  document.getElementById("hiddenCount").textContent = hiddenCount;

  const list = document.getElementById("hiddenList");
  list.textContent = "";

  if (!hiddenLog.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Nothing hidden yet.";
    list.appendChild(empty);
    return;
  }

  for (const entry of hiddenLog) {
    const row = document.createElement("div");
    row.className = "log-row";
    const time = new Date(entry.timestamp).toLocaleTimeString();
    const nameSpan = document.createElement("strong");
    nameSpan.textContent = getFriendlyName(entry.selector);
    row.append(`${time} · ${entry.domain} — removed ${entry.count} `, nameSpan);
    list.appendChild(row);
  }
}

async function initFocusLog() {
  const { hiddenCount = 0, hiddenLog = [] } = await chrome.storage.local.get([
    "hiddenCount",
    "hiddenLog",
  ]);
  renderFocusLog(hiddenCount, hiddenLog);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes.hiddenCount || changes.hiddenLog)) {
      chrome.storage.local.get(["hiddenCount", "hiddenLog"], (result) => {
        renderFocusLog(result.hiddenCount || 0, result.hiddenLog || []);
      });
    }
  });

  document.getElementById("clearLogBtn").addEventListener("click", () => {
    chrome.storage.local.set({ hiddenCount: 0, hiddenLog: [] });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initSiteToggles();
  initFocusLog();
});

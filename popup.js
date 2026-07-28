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
    summary.textContent = "Selectors";
    details.appendChild(summary);
    const ul = document.createElement("ul");
    for (const selector of site.selectors) {
      const li = document.createElement("li");
      const code = document.createElement("code");
      code.textContent = selector;
      li.appendChild(code);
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
    const code = document.createElement("code");
    code.textContent = entry.selector;
    row.append(`${time} · ${entry.domain} — removed ${entry.count} via `, code);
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

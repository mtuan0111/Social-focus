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

function initMasterToggle() {
  const masterToggle = document.getElementById('masterToggle');
  
  chrome.storage.local.get(['extensionEnabled'], (result) => {
    masterToggle.checked = result.extensionEnabled !== false;
  });

  masterToggle.addEventListener('change', (e) => {
    chrome.storage.local.set({ extensionEnabled: e.target.checked });
  });
}

async function initFocusSchedule() {
  const scheduleToggle = document.getElementById('scheduleToggle');
  const scheduleConfig = document.getElementById('scheduleConfig');
  const scheduleList = document.getElementById('scheduleList');
  const btnAddSchedule = document.getElementById('btnAddSchedule');

  let { focusSchedule = { enabled: false, schedules: [{ id: Date.now(), startTime: '09:00', endTime: '17:00', days: [1, 2, 3, 4, 5] }] } } = await chrome.storage.local.get(['focusSchedule']);

  if (focusSchedule.startTime && !focusSchedule.schedules) {
    focusSchedule.schedules = [{
      id: Date.now(),
      startTime: focusSchedule.startTime,
      endTime: focusSchedule.endTime,
      days: focusSchedule.days || [1, 2, 3, 4, 5]
    }];
    delete focusSchedule.startTime;
    delete focusSchedule.endTime;
    delete focusSchedule.days;
  }
  if (!focusSchedule.schedules) {
    focusSchedule.schedules = [];
  }

  scheduleToggle.checked = !!focusSchedule.enabled;
  scheduleConfig.style.display = focusSchedule.enabled ? 'block' : 'none';

  const saveState = async () => {
    await chrome.storage.local.set({ focusSchedule });
  };

  scheduleToggle.addEventListener('change', (e) => {
    focusSchedule.enabled = e.target.checked;
    scheduleConfig.style.display = e.target.checked ? 'block' : 'none';
    if (focusSchedule.enabled && focusSchedule.schedules.length === 0) {
      addSchedule();
    } else {
      saveState();
    }
  });

  btnAddSchedule.addEventListener('click', () => addSchedule());

  function addSchedule() {
    focusSchedule.schedules.push({
      id: Date.now(),
      startTime: '09:00',
      endTime: '17:00',
      days: [1, 2, 3, 4, 5]
    });
    saveState();
    renderSchedules();
  }

  function renderSchedules() {
    scheduleList.innerHTML = '';
    
    if (focusSchedule.schedules.length === 0) {
      scheduleList.innerHTML = '<em style="color: var(--sf-muted); font-size: 12px; text-align: center; display: block;">No schedules. Add one below!</em>';
      return;
    }

    focusSchedule.schedules.forEach((sched, index) => {
      const item = document.createElement('div');
      item.className = 'schedule-item';
      
      const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
      const daysHtml = dayLetters.map((d, i) => {
        const checked = sched.days.includes(i) ? 'checked' : '';
        return `<label class="day-btn" title="${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][i]}">
          <input type="checkbox" value="${i}" ${checked}><span>${d}</span>
        </label>`;
      }).join('');

      item.innerHTML = `
        <button class="btn-delete" title="Remove schedule" data-index="${index}">&times;</button>
        <div style="display: flex; gap: 8px; margin-bottom: 12px; padding-right: 20px;">
          <button class="btn-workdays" type="button" data-index="${index}" style="margin-top: 0; flex: 1; padding: 6px; font-size: 11px;">Workdays</button>
          <button class="btn-weekends" type="button" data-index="${index}" style="margin-top: 0; flex: 1; padding: 6px; font-size: 11px;">Weekends</button>
        </div>
        <div class="day-selectors" style="display: flex; justify-content: space-between; margin-bottom: 12px;">
          ${daysHtml}
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <div style="flex: 1;">
            <div style="font-size: 11px; color: var(--sf-muted); margin-bottom: 4px;">Start Time</div>
            <input type="time" class="time-start" value="${sched.startTime}" data-index="${index}" style="width: 100%; box-sizing: border-box; padding: 6px; border: 1px solid var(--sf-border); border-radius: 6px; font-family: inherit; color: var(--sf-text);">
          </div>
          <div style="flex: 1;">
            <div style="font-size: 11px; color: var(--sf-muted); margin-bottom: 4px;">End Time</div>
            <input type="time" class="time-end" value="${sched.endTime}" data-index="${index}" style="width: 100%; box-sizing: border-box; padding: 6px; border: 1px solid var(--sf-border); border-radius: 6px; font-family: inherit; color: var(--sf-text);">
          </div>
        </div>
      `;

      item.querySelector('.btn-delete').addEventListener('click', () => {
        focusSchedule.schedules.splice(index, 1);
        saveState();
        renderSchedules();
      });

      item.querySelector('.btn-workdays').addEventListener('click', () => {
        sched.days = [1, 2, 3, 4, 5];
        saveState();
        renderSchedules();
      });

      item.querySelector('.btn-weekends').addEventListener('click', () => {
        sched.days = [0, 6];
        saveState();
        renderSchedules();
      });

      item.querySelectorAll('.day-selectors input').forEach(input => {
        input.addEventListener('change', (e) => {
          const val = parseInt(e.target.value, 10);
          if (e.target.checked) {
            if (!sched.days.includes(val)) sched.days.push(val);
          } else {
            sched.days = sched.days.filter(d => d !== val);
          }
          saveState();
        });
      });

      item.querySelector('.time-start').addEventListener('change', (e) => {
        sched.startTime = e.target.value;
        saveState();
      });

      item.querySelector('.time-end').addEventListener('change', (e) => {
        sched.endTime = e.target.value;
        saveState();
      });

      scheduleList.appendChild(item);
    });
  }

  renderSchedules();
}

document.addEventListener("DOMContentLoaded", () => {
  initMasterToggle();
  initFocusSchedule();
  initSiteToggles();
  initFocusLog();
});

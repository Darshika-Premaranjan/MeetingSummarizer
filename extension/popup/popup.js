// popup/popup.js
// Controls the extension's on/off toggle, STT mode selector, and the
// "currently recording" status card. Reads/writes chrome.storage.local so
// content.js (running in the Meet/Teams tab) picks up changes immediately.

const DASHBOARD_URL = "http://localhost:5173";

const enableToggle = document.getElementById("enable-toggle");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const sttModeSelect = document.getElementById("stt-mode");
const sttHint = document.getElementById("stt-hint");
const activeSection = document.getElementById("active-meeting-section");
const activeMeetingTitle = document.getElementById("active-meeting-title");
const openDashboardBtn = document.getElementById("open-dashboard");
const openSettingsLink = document.getElementById("open-settings");

const STT_HINTS = {
  "web-speech":
    "Free. Runs in your browser. Hears your own mic clearly; other participants only as well as your speakers pick them up.",
  whisper:
    "More accurate, hears everyone in the call directly. Uses your OpenAI API key and costs a small amount per minute transcribed.",
};

async function init() {
  const { extensionEnabled, sttMode, currentMeetingId } = await chrome.storage.local.get([
    "extensionEnabled",
    "sttMode",
    "currentMeetingId",
  ]);

  enableToggle.checked = extensionEnabled !== false;
  sttModeSelect.value = sttMode || "web-speech";
  sttHint.textContent = STT_HINTS[sttModeSelect.value];

  updateStatusDisplay(enableToggle.checked, currentMeetingId);

  if (currentMeetingId) {
    try {
      const meeting = await MeetingApi.getMeeting(currentMeetingId);
      activeMeetingTitle.textContent = meeting.title;
      activeSection.hidden = false;
    } catch (_) {
      activeSection.hidden = true;
    }
  }
}

function updateStatusDisplay(enabled, currentMeetingId) {
  if (!enabled) {
    statusDot.classList.remove("is-live");
    statusText.textContent = "Off — won't record on Meet or Teams calls.";
  } else if (currentMeetingId) {
    statusDot.classList.add("is-live");
    statusText.textContent = "Recording an active call.";
  } else {
    statusDot.classList.remove("is-live");
    statusText.textContent = "On — will start automatically when a call begins.";
  }
}

enableToggle.addEventListener("change", async () => {
  await chrome.storage.local.set({ extensionEnabled: enableToggle.checked });
  updateStatusDisplay(enableToggle.checked, null);
});

sttModeSelect.addEventListener("change", async () => {
  await chrome.storage.local.set({ sttMode: sttModeSelect.value });
  sttHint.textContent = STT_HINTS[sttModeSelect.value];
});

openDashboardBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: DASHBOARD_URL });
});

openSettingsLink.addEventListener("click", async (e) => {
  e.preventDefault();
  const current = await getApiBaseUrl();
  const next = prompt("Backend API base URL:", current);
  if (next) {
    await chrome.storage.local.set({ apiBaseUrl: next });
    alert("Saved. Reload any open Meet/Teams tabs for this to take effect.");
  }
});

init();

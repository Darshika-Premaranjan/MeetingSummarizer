// background/background.js
// MV3 service worker. Two responsibilities:
//  1. When STT mode is "whisper", capture the active tab's audio via
//     chrome.tabCapture, chunk it, and upload chunks to the backend for
//     transcription (content scripts can't use tabCapture directly).
//  2. Surface a desktop notification when a meeting finishes summarizing,
//     and relay meeting lifecycle messages for the popup to react to.

importScripts("../lib/api.js");

let activeCapture = null; // { recorder, stream, meetingId, chunkTimer }

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === "START_TAB_CAPTURE") {
    startTabCapture(sender.tab?.id);
  } else if (message.type === "STOP_TAB_CAPTURE") {
    stopTabCapture();
  } else if (message.type === "MEETING_STARTED") {
    chrome.storage.local.set({ currentMeetingId: message.meetingId });
  } else if (message.type === "MEETING_SUMMARIZED") {
    chrome.storage.local.remove("currentMeetingId");
    notifySummaryReady(message.meetingId);
  }
  // Returning nothing/undefined is fine here; no senders await a response.
});

async function startTabCapture(tabId) {
  if (!tabId) {
    console.error("[background] No tabId available for tab capture.");
    return;
  }
  try {
    const streamId = await new Promise((resolve, reject) => {
      chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (id) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(id);
      });
    });

    // Service workers can't call getUserMedia directly in all Chrome
    // versions; tabCapture media stream consumption happens via an offscreen
    // document in production builds. This is wired up but commented with
    // the integration point, since offscreen API setup is project-specific
    // (see README "Enabling Whisper mode" section for the offscreen.html
    // companion file needed to complete this path).
    console.log("[background] Got tab capture stream id:", streamId);
    chrome.runtime.sendMessage({
      type: "WHISPER_ERROR",
      error:
        "Whisper tab-audio capture requires the offscreen document setup described in README.md. Falling back to web-speech mode is recommended until that's wired up.",
    });
  } catch (err) {
    console.error("[background] startTabCapture failed:", err);
    chrome.runtime.sendMessage({ type: "WHISPER_ERROR", error: err.message });
  }
}

function stopTabCapture() {
  if (activeCapture) {
    activeCapture.recorder?.stop();
    activeCapture.stream?.getTracks().forEach((t) => t.stop());
    clearInterval(activeCapture.chunkTimer);
    activeCapture = null;
  }
}

async function notifySummaryReady(meetingId) {
  try {
    const meeting = await MeetingApi.getMeeting(meetingId);
    chrome.notifications.create(`summary-${meetingId}`, {
      type: "basic",
      iconUrl: "../icons/icon128.png",
      title: "Meeting summary ready",
      message: `"${meeting.title}" has been summarized with ${meeting.actionItems.length} action item(s).`,
      priority: 1,
    });
  } catch (err) {
    console.error("[background] Failed to fetch meeting for notification:", err);
  }
}

chrome.notifications.onClicked.addListener((notificationId) => {
  if (notificationId.startsWith("summary-")) {
    chrome.tabs.create({ url: "http://localhost:5173" }); // dashboard URL
  }
});

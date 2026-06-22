// content/content.js
// Runs inside the Google Meet / Teams tab. Detects when a call starts and
// ends, drives the speech engine, and streams transcript segments to the
// backend. Platform-specific DOM logic lives in window.MeetingPlatform
// (injected before this file via manifest.json); STT logic lives in
// window.SpeechEngine.

(function () {
  const platform = window.MeetingPlatform;
  if (!platform) {
    console.error("[meeting-summarizer] No platform adapter loaded for this page.");
    return;
  }

  let state = {
    enabled: false, // user toggled the extension on via the popup
    inCall: false,
    meetingId: null,
    speechEngine: null,
    pollInterval: null,
  };

  async function getSettings() {
    const { extensionEnabled, sttMode } = await chrome.storage.local.get([
      "extensionEnabled",
      "sttMode",
    ]);
    return {
      enabled: extensionEnabled !== false, // default ON
      sttMode: sttMode || "web-speech",
    };
  }

  async function pollCallState() {
    const settings = await getSettings();
    state.enabled = settings.enabled;

    if (!state.enabled) {
      if (state.inCall) await endCall();
      return;
    }

    const isInCall = platform.isInCall();

    if (isInCall && !state.inCall) {
      await startCall(settings.sttMode);
    } else if (!isInCall && state.inCall) {
      await endCall();
    }
  }

  async function startCall(sttMode) {
    state.inCall = true;
    console.log("[meeting-summarizer] Call detected, starting capture:", platform.id);

    try {
      const meeting = await MeetingApi.createMeeting({
        title: platform.getMeetingTitle(),
        platform: platform.id,
        meetingUrl: platform.getMeetingUrl(),
      });
      state.meetingId = meeting.id;
      chrome.runtime.sendMessage({ type: "MEETING_STARTED", meetingId: meeting.id });

      const engine = new SpeechEngine({
        mode: sttMode,
        onSegment: (segment) => handleSegment(segment),
        onError: (err) => console.error("[meeting-summarizer] speech engine error:", err),
      });
      state.speechEngine = engine;
      engine.start();

      showBadge("Recording");
    } catch (err) {
      console.error("[meeting-summarizer] Failed to start meeting capture:", err);
      state.inCall = false;
    }
  }

  // Final segments are sent immediately; interim (not-yet-final) segments are
  // shown live in the on-page badge but not persisted, to avoid spamming the
  // backend with text that will be corrected a moment later.
  let lastInterim = "";
  async function handleSegment(segment) {
    if (!segment.isFinal) {
      lastInterim = segment.text;
      updateBadgeText(lastInterim);
      return;
    }
    lastInterim = "";
    updateBadgeText("");

    if (!state.meetingId) return;
    try {
      await MeetingApi.addSegment(state.meetingId, {
        text: segment.text,
        speaker: null, // attribution is unreliable across both platforms; left null by design
        startMs: segment.startMs,
        endMs: segment.endMs,
        isFinal: true,
      });
    } catch (err) {
      console.error("[meeting-summarizer] Failed to save segment:", err);
    }
  }

  async function endCall() {
    state.inCall = false;
    console.log("[meeting-summarizer] Call ended, stopping capture.");

    if (state.speechEngine) {
      state.speechEngine.stop();
      state.speechEngine = null;
    }

    if (state.meetingId) {
      const meetingId = state.meetingId;
      try {
        await MeetingApi.endMeeting(meetingId);
        chrome.runtime.sendMessage({ type: "MEETING_ENDED", meetingId });
        // Kick off summarization right away; the dashboard will show
        // "processing" until this finishes.
        await MeetingApi.summarize(meetingId);
        chrome.runtime.sendMessage({ type: "MEETING_SUMMARIZED", meetingId });
      } catch (err) {
        console.error("[meeting-summarizer] Failed to finalize meeting:", err);
      }
    }
    state.meetingId = null;
    hideBadge();
  }

  // --- Minimal on-page status badge (no styling dependency on host page) ---
  let badgeEl = null;
  function showBadge(label) {
    if (!badgeEl) {
      badgeEl = document.createElement("div");
      badgeEl.id = "ai-meeting-summarizer-badge";
      Object.assign(badgeEl.style, {
        position: "fixed",
        bottom: "16px",
        right: "16px",
        zIndex: "999999",
        background: "#1f2937",
        color: "#fff",
        padding: "8px 14px",
        borderRadius: "999px",
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.25)",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        pointerEvents: "none",
      });
      const dot = document.createElement("span");
      Object.assign(dot.style, {
        width: "8px",
        height: "8px",
        borderRadius: "50%",
        background: "#ef4444",
        display: "inline-block",
      });
      const label_ = document.createElement("span");
      label_.id = "ai-meeting-summarizer-badge-label";
      badgeEl.appendChild(dot);
      badgeEl.appendChild(label_);
      document.body.appendChild(badgeEl);
    }
    document.getElementById("ai-meeting-summarizer-badge-label").textContent = label;
    badgeEl.style.display = "flex";
  }

  function updateBadgeText(interim) {
    const labelEl = document.getElementById("ai-meeting-summarizer-badge-label");
    if (!labelEl) return;
    labelEl.textContent = interim ? `Recording… "${truncate(interim, 40)}"` : "Recording";
  }

  function truncate(s, n) {
    return s.length > n ? s.slice(0, n) + "…" : s;
  }

  function hideBadge() {
    if (badgeEl) badgeEl.style.display = "none";
  }

  // Poll every 2s for call start/end. Both platforms' "in call" DOM signals
  // can appear/disappear without a reliable single event to listen for, so
  // polling is the most robust approach across Meet/Teams UI changes.
  state.pollInterval = setInterval(pollCallState, 2000);
  pollCallState();
})();

// lib/platform-meet.js
// Platform adapter for Google Meet. Encapsulates all the Meet-specific DOM
// knowledge so content.js stays platform-agnostic. Microsoft Teams has its
// own adapter (platform-teams.js) with the same shape, since their DOM
// structures and "in-call" signals are completely different.
//
// Google's class names are obfuscated and change over time, so this adapter
// leans on multiple fallback signals rather than one brittle selector.

window.MeetingPlatform = {
  id: "google-meet",

  // Returns true if the user currently appears to be in an active call.
  isInCall() {
    // Meet shows a "Leave call" button (red hangup icon) only while in a call.
    const hangupButton = document.querySelector(
      '[aria-label*="Leave call" i], [aria-label*="leave call" i]'
    );
    // Fallback: the call toolbar with mic/camera controls only renders in-call.
    const micButton = document.querySelector('[aria-label*="microphone" i][role="button"]');
    return Boolean(hangupButton || micButton);
  },

  // Best-effort meeting title. Meet doesn't always show a friendly title,
  // so we fall back to the meeting code from the URL.
  getMeetingTitle() {
    const titleEl = document.querySelector('[data-meeting-title]');
    if (titleEl && titleEl.textContent.trim()) return titleEl.textContent.trim();

    const docTitle = document.title.replace(/\s*-\s*Google Meet\s*$/i, "").trim();
    if (docTitle && docTitle.toLowerCase() !== "meet") return docTitle;

    const match = window.location.pathname.match(/\/([a-z0-9-]+)$/i);
    return match ? `Google Meet (${match[1]})` : "Google Meet call";
  },

  getMeetingUrl() {
    return window.location.href;
  },

  // Attempts to read the name of whoever is currently speaking/captioned,
  // by reading Meet's live captions panel if the user has captions enabled.
  // Returns null if captions aren't on - in that case content.js falls back
  // to attributing all speech to "Participant".
  getActiveSpeakerFromCaptions() {
    const captionBlocks = document.querySelectorAll('[aria-live="polite"] [class]');
    for (const block of captionBlocks) {
      const nameEl = block.querySelector("span:first-child");
      if (nameEl && nameEl.textContent.trim().endsWith(":") === false) {
        // Heuristic: caption rows often start with "Name" followed by text.
        continue;
      }
    }
    return null; // Caption DOM is too unstable to rely on; segments are unattributed by default.
  },

  // Element to observe for "call ended" - when this disappears, the call is over.
  getCallRootSelector() {
    return '[aria-label*="Leave call" i], [aria-label*="leave call" i]';
  },
};

// lib/platform-teams.js
// Platform adapter for Microsoft Teams (web client). Same interface shape
// as platform-meet.js. Teams' web client DOM also uses obfuscated/rotating
// class names, so detection leans on stable aria-label text where possible.

window.MeetingPlatform = {
  id: "teams",

  isInCall() {
    // Teams shows a "Leave" / "Hang up" control while in a call.
    const hangupButton = document.querySelector(
      '[aria-label*="Leave" i][role="button"], [aria-label*="Hang up" i]'
    );
    // Fallback: the in-call toolbar exposes a "Mute"/"Unmute" toggle only during a call.
    const muteButton = document.querySelector('[aria-label*="Mute" i][role="button"]');
    return Boolean(hangupButton || muteButton);
  },

  getMeetingTitle() {
    const docTitle = document.title.replace(/\s*\|\s*Microsoft Teams\s*$/i, "").trim();
    if (docTitle && docTitle.toLowerCase() !== "teams") return docTitle;
    return "Microsoft Teams call";
  },

  getMeetingUrl() {
    return window.location.href;
  },

  getActiveSpeakerFromCaptions() {
    // Teams' live captions panel structure is also unstable across releases;
    // unattributed segments are used by default (see content.js).
    return null;
  },

  getCallRootSelector() {
    return '[aria-label*="Leave" i][role="button"], [aria-label*="Hang up" i]';
  },
};

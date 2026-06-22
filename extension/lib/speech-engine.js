// lib/speech-engine.js
// Pluggable speech-to-text engine for the content script.
//
// Mode "web-speech" (default, free): uses the browser's built-in
// SpeechRecognition API directly on the tab's microphone-equivalent input.
// IMPORTANT CAVEAT: the Web Speech API can only listen to the actual
// microphone the OS provides to Chrome, not arbitrary tab audio. For a
// meeting, that means it captures what the user's own mic picks up -
// reliable for the local user's speech, and for remote participants' voices
// to the extent they're audible through the room speakers when using one mic
// (works well in shared rooms / speakerphone setups; for fully separate
// remote audio you'd need mode "whisper" below, which taps actual tab audio).
//
// Mode "whisper" (paid, more accurate, true tab-audio capture): records the
// tab's audio output via chrome.tabCapture in the background script, chunks
// it, and POSTs each chunk to the backend, which transcribes via OpenAI
// Whisper and returns text. This mode hears everyone in the call, not just
// what the mic picks up, because it captures the tab's actual audio stream.
//
// Both modes emit the same event shape via the onSegment callback:
//   { text, isFinal, startMs, endMs }
// so content.js doesn't need to know which mode is active.

class SpeechEngine {
  constructor({ mode, onSegment, onError }) {
    this.mode = mode || "web-speech";
    this.onSegment = onSegment || (() => {});
    this.onError = onError || ((e) => console.error("[speech-engine]", e));
    this.recognition = null;
    this.running = false;
    this.sessionStartTime = null;
  }

  start() {
    this.sessionStartTime = Date.now();
    if (this.mode === "web-speech") {
      this._startWebSpeech();
    } else if (this.mode === "whisper") {
      this._startWhisperCapture();
    } else {
      this.onError(new Error(`Unknown speech engine mode: ${this.mode}`));
    }
  }

  stop() {
    this.running = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (_) {
        /* already stopped */
      }
      this.recognition = null;
    }
    if (this._whisperStopFn) {
      this._whisperStopFn();
      this._whisperStopFn = null;
    }
  }

  // --- Web Speech API mode ---
  _startWebSpeech() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.onError(
        new Error(
          "SpeechRecognition is not available in this browser. Use Chrome, or switch STT mode to 'whisper'."
        )
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        if (!text) continue;
        this.onSegment({
          text,
          isFinal: result.isFinal,
          startMs: Date.now() - this.sessionStartTime,
          endMs: Date.now() - this.sessionStartTime,
        });
      }
    };

    recognition.onerror = (event) => {
      // "no-speech" fires constantly during silence; not a real error.
      if (event.error === "no-speech") return;
      this.onError(new Error(`SpeechRecognition error: ${event.error}`));
    };

    // The Web Speech API auto-stops after periods of silence or ~60s in
    // some Chrome versions; auto-restart keeps the session continuous for
    // the whole meeting until stop() is explicitly called.
    recognition.onend = () => {
      if (this.running) {
        try {
          recognition.start();
        } catch (_) {
          /* ignore double-start races */
        }
      }
    };

    this.recognition = recognition;
    this.running = true;
    recognition.start();
  }

  // --- Whisper (tab audio) mode ---
  // Recording the actual tab audio requires chrome.tabCapture, which is only
  // available in the background service worker (not content scripts). This
  // method delegates to the background script via messaging and just wires
  // up the callback path; background.js does the MediaRecorder + upload work.
  _startWhisperCapture() {
    this.running = true;
    const listener = (message) => {
      if (message.type === "WHISPER_SEGMENT" && this.running) {
        this.onSegment({
          text: message.text,
          isFinal: true,
          startMs: message.startMs,
          endMs: message.endMs,
        });
      }
      if (message.type === "WHISPER_ERROR" && this.running) {
        this.onError(new Error(message.error));
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    chrome.runtime.sendMessage({ type: "START_TAB_CAPTURE" });

    this._whisperStopFn = () => {
      chrome.runtime.sendMessage({ type: "STOP_TAB_CAPTURE" });
      chrome.runtime.onMessage.removeListener(listener);
    };
  }
}

window.SpeechEngine = SpeechEngine;

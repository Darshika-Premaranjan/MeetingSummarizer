// providers/stt-factory.js
// Returns the configured backend STT provider, or null if STT_PROVIDER is
// "web-speech" (in which case transcription happens client-side in the
// extension and the backend just stores text, never audio).

const { WhisperSTTProvider } = require("./stt-whisper");

function getSTTProvider() {
  const provider = (process.env.STT_PROVIDER || "web-speech").toLowerCase();

  if (provider === "web-speech") {
    return null; // no backend work needed; extension sends text directly
  }

  if (provider === "whisper") {
    return new WhisperSTTProvider({ apiKey: process.env.OPENAI_API_KEY });
  }

  throw new Error(
    `Unknown STT_PROVIDER "${provider}". Use "web-speech" or "whisper".`
  );
}

module.exports = { getSTTProvider };

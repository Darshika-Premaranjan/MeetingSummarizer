// providers/stt-whisper.js
// Used only when STT_PROVIDER=whisper. The extension records audio chunks
// (webm/opus) and POSTs them to /api/meetings/:id/audio-chunk, which calls
// this provider to transcribe each chunk via OpenAI's Whisper API.
//
// Interface contract: async transcribeChunk(buffer, mimeType) -> { text }
// This same interface could be implemented for AssemblyAI, Deepgram, etc.
// by adding a sibling file and wiring it into stt-factory.js.

const OpenAI = require("openai");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { v4: uuid } = require("uuid");

class WhisperSTTProvider {
  constructor({ apiKey }) {
    if (!apiKey) {
      throw new Error(
        "OPENAI_API_KEY is not set. Required for STT_PROVIDER=whisper."
      );
    }
    this.client = new OpenAI({ apiKey });
  }

  async transcribeChunk(buffer, mimeType = "audio/webm") {
    // The OpenAI SDK needs a file-like object; write to a temp file.
    const ext = mimeType.includes("webm") ? "webm" : "wav";
    const tmpPath = path.join(os.tmpdir(), `chunk-${uuid()}.${ext}`);
    fs.writeFileSync(tmpPath, buffer);

    try {
      const result = await this.client.audio.transcriptions.create({
        file: fs.createReadStream(tmpPath),
        model: "whisper-1",
        response_format: "json",
      });
      return { text: result.text || "" };
    } finally {
      fs.unlink(tmpPath, () => {});
    }
  }
}

module.exports = { WhisperSTTProvider };

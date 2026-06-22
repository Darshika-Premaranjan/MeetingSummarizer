// routes/transcripts.js
const express = require("express");
const multer = require("multer");
const { prisma } = require("../db/client");
const { getSTTProvider } = require("../providers/stt-factory");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// Receive a transcript segment as plain text. Used when STT_PROVIDER=web-speech,
// since the extension already did speech-to-text in the browser via the
// Web Speech API and just needs to ship the resulting text up.
router.post("/:meetingId/segment", async (req, res) => {
  try {
    const { meetingId } = req.params;
    const { text, speaker, startMs, endMs, isFinal } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: "text is required" });
    }

    const transcript = await prisma.transcript.findUnique({ where: { meetingId } });
    if (!transcript) return res.status(404).json({ error: "Transcript not found for meeting" });

    const segment = await prisma.transcriptSegment.create({
      data: {
        transcriptId: transcript.id,
        text: text.trim(),
        speaker: speaker || null,
        startMs: startMs ?? null,
        endMs: endMs ?? null,
        isFinal: isFinal !== false,
      },
    });

    // Append to the running fullText cache for fast summarization later.
    await prisma.transcript.update({
      where: { id: transcript.id },
      data: {
        fullText: transcript.fullText
          ? `${transcript.fullText}\n${speaker ? `${speaker}: ` : ""}${text.trim()}`
          : `${speaker ? `${speaker}: ` : ""}${text.trim()}`,
      },
    });

    res.status(201).json(segment);
  } catch (err) {
    console.error("POST /transcripts/:meetingId/segment failed:", err);
    res.status(500).json({ error: "Failed to save segment" });
  }
});

// Receive a raw audio chunk for backend transcription. Used when
// STT_PROVIDER=whisper. The extension records short audio blobs (e.g. every
// 15-30s) via MediaRecorder and posts them here as multipart/form-data.
router.post("/:meetingId/audio-chunk", upload.single("audio"), async (req, res) => {
  try {
    const sttProvider = getSTTProvider();
    if (!sttProvider) {
      return res.status(400).json({
        error: "STT_PROVIDER is set to web-speech; audio chunks are not accepted in this mode.",
      });
    }
    if (!req.file) return res.status(400).json({ error: "audio file is required" });

    const { meetingId } = req.params;
    const transcript = await prisma.transcript.findUnique({ where: { meetingId } });
    if (!transcript) return res.status(404).json({ error: "Transcript not found for meeting" });

    const { text } = await sttProvider.transcribeChunk(req.file.buffer, req.file.mimetype);
    if (!text.trim()) return res.status(200).json({ skipped: true, reason: "empty transcription" });

    const segment = await prisma.transcriptSegment.create({
      data: { transcriptId: transcript.id, text: text.trim(), isFinal: true },
    });

    await prisma.transcript.update({
      where: { id: transcript.id },
      data: { fullText: transcript.fullText ? `${transcript.fullText}\n${text.trim()}` : text.trim() },
    });

    res.status(201).json(segment);
  } catch (err) {
    console.error("POST /transcripts/:meetingId/audio-chunk failed:", err);
    res.status(500).json({ error: "Failed to transcribe audio chunk" });
  }
});

module.exports = router;

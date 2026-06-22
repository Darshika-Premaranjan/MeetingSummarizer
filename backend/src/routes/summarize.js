// routes/summarize.js
const express = require("express");
const { prisma } = require("../db/client");
const { getLLMProvider } = require("../providers/llm-factory");

const router = express.Router();

// Trigger summarization + action item extraction for a meeting.
// Called by the extension once a meeting ends (or manually from the dashboard).
router.post("/:meetingId", async (req, res) => {
  try {
    const { meetingId } = req.params;

    const meeting = await prisma.meeting.findUnique({
      where: { id: meetingId },
      include: { transcript: true },
    });
    if (!meeting) return res.status(404).json({ error: "Meeting not found" });
    if (!meeting.transcript || !meeting.transcript.fullText.trim()) {
      return res.status(400).json({ error: "No transcript text to summarize yet" });
    }

    const llm = getLLMProvider();
    const result = await llm.summarize(meeting.transcript.fullText);

    const summary = await prisma.summary.upsert({
      where: { meetingId },
      update: {
        overview: result.overview,
        keyPoints: JSON.stringify(result.keyPoints),
        decisions: JSON.stringify(result.decisions),
        aiProvider: process.env.LLM_PROVIDER || "anthropic",
        model: process.env.LLM_PROVIDER === "openai"
          ? (process.env.OPENAI_MODEL || "gpt-4o-mini")
          : (process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6"),
      },
      create: {
        meetingId,
        overview: result.overview,
        keyPoints: JSON.stringify(result.keyPoints),
        decisions: JSON.stringify(result.decisions),
        aiProvider: process.env.LLM_PROVIDER || "anthropic",
        model: process.env.LLM_PROVIDER === "openai"
          ? (process.env.OPENAI_MODEL || "gpt-4o-mini")
          : (process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6"),
      },
    });

    // Replace existing action items for this meeting with the freshly extracted set.
    await prisma.actionItem.deleteMany({ where: { meetingId } });
    if (result.actionItems.length > 0) {
      await prisma.actionItem.createMany({
        data: result.actionItems.map((a) => ({
          meetingId,
          description: a.description,
          assigneeName: a.assigneeName,
          dueDate: a.dueDate ? new Date(a.dueDate) : null,
          priority: a.priority,
        })),
      });
    }

    const updated = await prisma.meeting.update({
      where: { id: meetingId },
      data: { status: "completed" },
      include: { summary: true, actionItems: true, transcript: true },
    });

    res.json(updated);
  } catch (err) {
    console.error("POST /summarize/:meetingId failed:", err);
    await prisma.meeting
      .update({ where: { id: req.params.meetingId }, data: { status: "failed" } })
      .catch(() => {});
    res.status(500).json({ error: err.message || "Summarization failed" });
  }
});

module.exports = router;

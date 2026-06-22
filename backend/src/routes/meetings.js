// routes/meetings.js
const express = require("express");
const { prisma } = require("../db/client");

const router = express.Router();

// Create a new meeting record (called when the extension detects a meeting started)
router.post("/", async (req, res) => {
  try {
    const { title, platform, meetingUrl, ownerEmail } = req.body;

    let ownerId = null;
    if (ownerEmail) {
      const owner = await prisma.user.upsert({
        where: { email: ownerEmail },
        update: {},
        create: { email: ownerEmail },
      });
      ownerId = owner.id;
    }

    const meeting = await prisma.meeting.create({
      data: {
        title: title || `Meeting ${new Date().toLocaleString()}`,
        platform: platform || "other",
        meetingUrl,
        ownerId,
        transcript: { create: { sttProvider: process.env.STT_PROVIDER || "web-speech" } },
      },
      include: { transcript: true },
    });

    res.status(201).json(meeting);
  } catch (err) {
    console.error("POST /meetings failed:", err);
    res.status(500).json({ error: "Failed to create meeting" });
  }
});

// List meetings (most recent first), with summary + action item counts
router.get("/", async (req, res) => {
  try {
    const meetings = await prisma.meeting.findMany({
      orderBy: { startedAt: "desc" },
      include: {
        summary: true,
        _count: { select: { actionItems: true } },
      },
      take: 100,
    });
    res.json(meetings);
  } catch (err) {
    console.error("GET /meetings failed:", err);
    res.status(500).json({ error: "Failed to list meetings" });
  }
});

// Get one meeting with full transcript, summary, action items
router.get("/:id", async (req, res) => {
  try {
    const meeting = await prisma.meeting.findUnique({
      where: { id: req.params.id },
      include: {
        transcript: { include: { segments: { orderBy: { createdAt: "asc" } } } },
        summary: true,
        actionItems: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!meeting) return res.status(404).json({ error: "Meeting not found" });
    res.json(meeting);
  } catch (err) {
    console.error("GET /meetings/:id failed:", err);
    res.status(500).json({ error: "Failed to fetch meeting" });
  }
});

// Mark a meeting as ended (called when extension detects the call ended / tab closed)
router.post("/:id/end", async (req, res) => {
  try {
    const meeting = await prisma.meeting.update({
      where: { id: req.params.id },
      data: { endedAt: new Date(), status: "processing" },
    });
    res.json(meeting);
  } catch (err) {
    console.error("POST /meetings/:id/end failed:", err);
    res.status(500).json({ error: "Failed to end meeting" });
  }
});

module.exports = router;

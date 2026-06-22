// routes/actionItems.js
const express = require("express");
const { prisma } = require("../db/client");

const router = express.Router();

// List all action items across all meetings, optionally filtered by status.
// Powers the dashboard's "My Action Items" view.
router.get("/", async (req, res) => {
  try {
    const { status } = req.query;
    const items = await prisma.actionItem.findMany({
      where: status ? { status } : undefined,
      include: { meeting: { select: { id: true, title: true, platform: true } } },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });
    res.json(items);
  } catch (err) {
    console.error("GET /action-items failed:", err);
    res.status(500).json({ error: "Failed to list action items" });
  }
});

// Update an action item (mark done, snooze, edit due date/assignee/priority).
router.patch("/:id", async (req, res) => {
  try {
    const { status, dueDate, assigneeName, priority, description } = req.body;
    const item = await prisma.actionItem.update({
      where: { id: req.params.id },
      data: {
        ...(status !== undefined && { status }),
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
        ...(assigneeName !== undefined && { assigneeName }),
        ...(priority !== undefined && { priority }),
        ...(description !== undefined && { description }),
      },
    });
    res.json(item);
  } catch (err) {
    console.error("PATCH /action-items/:id failed:", err);
    res.status(500).json({ error: "Failed to update action item" });
  }
});

// Manually add an action item (in case the AI missed one).
router.post("/", async (req, res) => {
  try {
    const { meetingId, description, assigneeName, dueDate, priority } = req.body;
    if (!meetingId || !description) {
      return res.status(400).json({ error: "meetingId and description are required" });
    }
    const item = await prisma.actionItem.create({
      data: {
        meetingId,
        description,
        assigneeName: assigneeName || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        priority: priority || "medium",
      },
    });
    res.status(201).json(item);
  } catch (err) {
    console.error("POST /action-items failed:", err);
    res.status(500).json({ error: "Failed to create action item" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    await prisma.actionItem.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (err) {
    console.error("DELETE /action-items/:id failed:", err);
    res.status(500).json({ error: "Failed to delete action item" });
  }
});

module.exports = router;

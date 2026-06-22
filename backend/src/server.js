// server.js
require("dotenv").config();
const express = require("express");
const cors = require("cors");

const meetingsRouter = require("./routes/meetings");
const transcriptsRouter = require("./routes/transcripts");
const summarizeRouter = require("./routes/summarize");
const actionItemsRouter = require("./routes/actionItems");
const { startReminderJob, runReminderSweep } = require("./jobs/reminderJob");

const app = express();

app.use(cors()); // Chrome extensions send requests with an opaque/extension origin; kept open for local dev.
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    llmProvider: process.env.LLM_PROVIDER || "anthropic",
    sttProvider: process.env.STT_PROVIDER || "web-speech",
  });
});

app.use("/api/meetings", meetingsRouter);
app.use("/api/transcripts", transcriptsRouter);
app.use("/api/summarize", summarizeRouter);
app.use("/api/action-items", actionItemsRouter);

// Manual trigger to test the reminder sweep without waiting for the cron tick.
app.post("/api/reminders/run-now", async (req, res) => {
  try {
    await runReminderSweep();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`AI Meeting Summarizer backend running on http://localhost:${PORT}`);
  startReminderJob();
});

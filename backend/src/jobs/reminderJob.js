// jobs/reminderJob.js
// Runs on a cron schedule (REMINDER_CRON, default every 30 min). Finds open
// action items that are due soon or overdue and haven't been reminded about
// recently, then sends a reminder (email if SMTP is configured, otherwise
// logs to console so the feature is visible/testable without real SMTP).

const cron = require("node-cron");
const nodemailer = require("nodemailer");
const { prisma } = require("../db/client");

const MIN_HOURS_BETWEEN_REMINDERS = 12;

function buildTransport() {
  if (!process.env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
}

async function sendReminder(transport, item) {
  const recipient = item.assignee?.email;
  const subject = `Reminder: "${item.description}" is ${item.dueDate && item.dueDate < new Date() ? "overdue" : "due soon"}`;
  const body = [
    `Action item from meeting: ${item.meeting.title}`,
    ``,
    `Task: ${item.description}`,
    item.dueDate ? `Due: ${item.dueDate.toLocaleString()}` : `Due: no deadline set`,
    `Priority: ${item.priority}`,
  ].join("\n");

  if (transport && recipient) {
    await transport.sendMail({
      from: process.env.SMTP_FROM || "noreply@example.com",
      to: recipient,
      subject,
      text: body,
    });
    console.log(`[reminder] emailed ${recipient} about action item ${item.id}`);
  } else {
    // No SMTP configured (or no assignee email) — log instead so reminders
    // are still observable. The dashboard also surfaces overdue items.
    console.log(`[reminder] (no email sent) ${subject} -> ${recipient || "unassigned"}`);
  }
}

async function runReminderSweep() {
  const transport = buildTransport();
  const cutoff = new Date(Date.now() - MIN_HOURS_BETWEEN_REMINDERS * 60 * 60 * 1000);
  const now = new Date();
  const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000); // due within next 24h

  const candidates = await prisma.actionItem.findMany({
    where: {
      status: "open",
      dueDate: { not: null, lte: soon },
      OR: [{ lastReminderAt: null }, { lastReminderAt: { lt: cutoff } }],
    },
    include: { meeting: { select: { title: true } }, assignee: true },
  });

  for (const item of candidates) {
    try {
      await sendReminder(transport, item);
      await prisma.actionItem.update({
        where: { id: item.id },
        data: { remindersSent: { increment: 1 }, lastReminderAt: new Date() },
      });
    } catch (err) {
      console.error(`[reminder] failed to remind for action item ${item.id}:`, err.message);
    }
  }

  if (candidates.length === 0) {
    console.log("[reminder] sweep complete, no action items due for a reminder");
  }
}

function startReminderJob() {
  const schedule = process.env.REMINDER_CRON || "*/30 * * * *";
  cron.schedule(schedule, () => {
    runReminderSweep().catch((err) => console.error("[reminder] sweep crashed:", err));
  });
  console.log(`[reminder] job scheduled with cron "${schedule}"`);
}

module.exports = { startReminderJob, runReminderSweep };

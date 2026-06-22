// prisma/seed.js
// Creates one sample meeting with a transcript and a couple of action items,
// so the dashboard has something to show without needing a real Meet/Teams
// call first. Run with: npm run seed

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const meeting = await prisma.meeting.create({
    data: {
      title: "Sprint Planning — Sample Data",
      platform: "google-meet",
      meetingUrl: "https://meet.google.com/sample-demo",
      status: "completed",
      endedAt: new Date(),
      transcript: {
        create: {
          sttProvider: "web-speech",
          fullText:
            "Darshi: Let's go over the TBSBE e-invoice bug before we plan the sprint.\n" +
            "Sam: Sure. Did we confirm the root cause yet?\n" +
            "Darshi: Yes, it's a null result_key reaching Archive_API. I'll patch Print_Invoices by Friday.\n" +
            "Sam: Great. I'll review the migration script for TBSUK once that's in.",
          segments: {
            create: [
              { text: "Let's go over the TBSBE e-invoice bug before we plan the sprint.", speaker: "Darshi", startMs: 0, endMs: 4000 },
              { text: "Sure. Did we confirm the root cause yet?", speaker: "Sam", startMs: 4000, endMs: 7000 },
              { text: "Yes, it's a null result_key reaching Archive_API. I'll patch Print_Invoices by Friday.", speaker: "Darshi", startMs: 7000, endMs: 13000 },
              { text: "Great. I'll review the migration script for TBSUK once that's in.", speaker: "Sam", startMs: 13000, endMs: 17000 },
            ],
          },
        },
      },
      summary: {
        create: {
          overview:
            "The team reviewed the open TBSBE e-invoice defect and confirmed the root cause. A fix and a follow-up review were assigned with a deadline.",
          keyPoints: JSON.stringify([
            "Root cause of the e-invoice send failure confirmed: null result_key reaching Archive_API.",
            "Fix will target the Print_Invoices path.",
          ]),
          decisions: JSON.stringify([
            "Patch Print_Invoices to populate latest_result_key before merging the sprint.",
          ]),
          aiProvider: "anthropic",
          model: "claude-sonnet-4-6",
        },
      },
      actionItems: {
        create: [
          {
            description: "Patch Print_Invoices to populate invoice_tab.latest_result_key",
            assigneeName: "Darshi",
            priority: "high",
            dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          },
          {
            description: "Review the Customer Agreements → Sales Price Lists migration script for TBSUK",
            assigneeName: "Sam",
            priority: "medium",
          },
        ],
      },
    },
  });

  console.log(`Seeded meeting: ${meeting.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

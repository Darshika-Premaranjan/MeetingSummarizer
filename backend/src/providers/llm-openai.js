// providers/llm-openai.js
// Implements the LLM provider interface using OpenAI's chat completions.
// Interface contract (shared with llm-anthropic.js):
//   async summarize(transcriptText) -> { overview, keyPoints[], decisions[], actionItems[] }

const OpenAI = require("openai");

const SYSTEM_PROMPT = `You are an assistant that reads meeting transcripts and extracts structured information.
Always respond with STRICT JSON only, no markdown fences, no preamble, matching exactly this shape:

{
  "overview": "2-4 sentence plain-language summary of what the meeting was about and what was discussed",
  "keyPoints": ["short bullet point", "..."],
  "decisions": ["decision that was made", "..."],
  "actionItems": [
    {
      "description": "what needs to be done, written as a clear task",
      "assigneeName": "name mentioned in transcript, or null if unclear",
      "dueDate": "ISO 8601 date if a deadline was mentioned, or null",
      "priority": "low" | "medium" | "high"
    }
  ]
}

Rules:
- Only extract action items that are real commitments or tasks, not casual remarks.
- If no due date is mentioned, set dueDate to null. Do not invent dates.
- If speaker names aren't in the transcript, set assigneeName to null. Do not guess.
- Keep keyPoints and decisions concise, factual, and grounded only in the transcript text.
- If the transcript is too short or empty to summarize meaningfully, return empty arrays and a brief overview saying so.`;

class OpenAILLMProvider {
  constructor({ apiKey, model }) {
    if (!apiKey) {
      throw new Error(
        "OPENAI_API_KEY is not set. Add it to backend/.env to use the OpenAI provider."
      );
    }
    this.client = new OpenAI({ apiKey });
    this.model = model || "gpt-4o-mini";
  }

  async summarize(transcriptText) {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Meeting transcript:\n\n${transcriptText}`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content || "{}";
    return parseAndValidate(raw);
  }
}

function parseAndValidate(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error("LLM returned invalid JSON: " + err.message);
  }
  return {
    overview: parsed.overview || "",
    keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
    actionItems: Array.isArray(parsed.actionItems)
      ? parsed.actionItems.map((a) => ({
          description: a.description || "",
          assigneeName: a.assigneeName || null,
          dueDate: a.dueDate || null,
          priority: ["low", "medium", "high"].includes(a.priority)
            ? a.priority
            : "medium",
        }))
      : [],
  };
}

module.exports = { OpenAILLMProvider, parseAndValidate, SYSTEM_PROMPT };

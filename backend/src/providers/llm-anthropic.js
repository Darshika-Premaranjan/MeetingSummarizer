// providers/llm-anthropic.js
// Implements the LLM provider interface using Anthropic's Messages API.
// Same interface contract as llm-openai.js: async summarize(text) -> structured object

const Anthropic = require("@anthropic-ai/sdk");
const { parseAndValidate, SYSTEM_PROMPT } = require("./llm-openai");

class AnthropicLLMProvider {
  constructor({ apiKey, model }) {
    if (!apiKey) {
      throw new Error(
        "ANTHROPIC_API_KEY is not set. Add it to backend/.env to use the Anthropic provider."
      );
    }
    this.client = new Anthropic({ apiKey });
    this.model = model || "claude-sonnet-4-6";
  }

  async summarize(transcriptText) {
    const message = await this.client.messages.create({
      model: this.model,
      max_tokens: 2000,
      temperature: 0.2,
      system: SYSTEM_PROMPT + "\n\nRespond with ONLY the JSON object, nothing else.",
      messages: [
        {
          role: "user",
          content: `Meeting transcript:\n\n${transcriptText}`,
        },
      ],
    });

    const textBlock = message.content.find((b) => b.type === "text");
    const raw = textBlock ? textBlock.text.trim() : "{}";
    const cleaned = raw.replace(/^```json\s*|```$/g, "").trim();
    return parseAndValidate(cleaned);
  }
}

module.exports = { AnthropicLLMProvider };

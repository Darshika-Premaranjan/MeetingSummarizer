// providers/llm-factory.js
// Single entry point the rest of the app uses. Reads LLM_PROVIDER from env
// and returns an object with a `summarize(text)` method, regardless of which
// underlying provider is configured. This is the only file that needs to
// change if a new LLM provider is added later.

const { OpenAILLMProvider } = require("./llm-openai");
const { AnthropicLLMProvider } = require("./llm-anthropic");

function getLLMProvider() {
  const provider = (process.env.LLM_PROVIDER || "anthropic").toLowerCase();

  if (provider === "openai") {
    return new OpenAILLMProvider({
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL,
    });
  }

  if (provider === "anthropic") {
    return new AnthropicLLMProvider({
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL,
    });
  }

  throw new Error(
    `Unknown LLM_PROVIDER "${provider}". Use "openai" or "anthropic".`
  );
}

module.exports = { getLLMProvider };

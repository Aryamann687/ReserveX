export class LLMError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "LLMError";
    this.status = status;
  }
}

const TIMEOUT_MS = 20000;

export const isLLMConfigured = () =>
  Boolean(
    process.env.LLM_API_KEY && process.env.LLM_BASE_URL && process.env.LLM_MODEL
  );

export const chatCompletion = async ({ messages, tools }) => {
  if (!isLLMConfigured()) {
    throw new LLMError("LLM provider is not configured");
  }

  const baseUrl = process.env.LLM_BASE_URL.replace(/\/+$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  const body = {
    model: process.env.LLM_MODEL,
    messages,
    temperature: 0.2,
  };
  if (tools?.length) {
    body.tools = tools;
    body.tool_choice = "auto";
  }

  let response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    throw new LLMError(
      error.name === "AbortError"
        ? "LLM request timed out"
        : "Could not reach the LLM provider"
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new LLMError(`LLM provider returned HTTP ${response.status}`, response.status);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new LLMError("LLM provider returned invalid JSON");
  }

  const message = data?.choices?.[0]?.message;
  if (!message) {
    throw new LLMError("LLM provider returned an unexpected response shape");
  }

  return message;
};
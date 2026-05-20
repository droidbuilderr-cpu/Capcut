// Tiny OpenAI-compatible chat client. Same env-var contract as the Python pipeline.
//   VS_LLM_API_KEY     (required to enable LLM mode)
//   VS_LLM_BASE_URL    (default: https://api.groq.com/openai/v1)
//   VS_LLM_MODEL       (default: llama-3.3-70b-versatile)

export function llmAvailable(): boolean {
  return Boolean(process.env.VS_LLM_API_KEY);
}

export interface ChatOptions {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  model?: string;
  baseUrl?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export async function chat(opts: ChatOptions): Promise<string | null> {
  const apiKey = process.env.VS_LLM_API_KEY;
  if (!apiKey) return null;

  const baseUrl =
    opts.baseUrl || process.env.VS_LLM_BASE_URL || "https://api.groq.com/openai/v1";
  const model =
    opts.model || process.env.VS_LLM_MODEL || "llama-3.3-70b-versatile";

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 30_000);

  try {
    const resp = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.95,
        max_tokens: opts.maxTokens ?? 600,
      }),
      signal: ctrl.signal,
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      console.warn(`[llm] non-OK ${resp.status}: ${text.slice(0, 200)}`);
      return null;
    }

    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content ?? null;
  } catch (err) {
    console.warn(`[llm] request failed, falling back to template:`, err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

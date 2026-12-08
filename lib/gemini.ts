import { GoogleGenAI, type GenerateContentParameters } from "@google/genai";

if (!process.env.GEMINI_API_KEY) {
  console.warn("GEMINI_API_KEY is not set in environment variables.");
}

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export const GEMINI_MODEL = "gemini-4-hydrogen";

// Candidate models for automatic failover when transient demand or rate limits occur
export const CANDIDATE_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
] as const;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function extractErrorMessage(err: unknown): string {
  if (!err) return "An unexpected error occurred.";
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { error?: { message?: string } };
      if (parsed?.error?.message) {
        return parsed.error.message;
      }
    }
  } catch {
    // Not JSON
  }
  return raw;
}

export async function generateContentWithFailover(params: {
  contents: GenerateContentParameters["contents"];
  config: GenerateContentParameters["config"];
}) {
  let lastError: unknown = null;

  for (const modelName of CANDIDATE_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: params.contents,
          config: params.config,
        });

        if (response && response.text) {
          return response;
        }
      } catch (err: unknown) {
        lastError = err;
        const errMsg = err instanceof Error ? err.message : String(err);
        const isTransient =
          errMsg.includes("503") ||
          errMsg.includes("UNAVAILABLE") ||
          errMsg.includes("high demand") ||
          errMsg.includes("429") ||
          errMsg.includes("RESOURCE_EXHAUSTED");

        console.warn(
          `Gemini attempt ${attempt} for model ${modelName} failed: ${errMsg.slice(0, 150)}`
        );

        if (isTransient && attempt < 2) {
          await sleep(1000 * attempt);
          continue;
        }

        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to generate content across available models.");
}

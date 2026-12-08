import dns from "node:dns/promises";
import net from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { generateContentWithFailover, extractErrorMessage } from "@/lib/gemini";
import { verifyTeacherToken } from "@/lib/teacherAuth";
import { Difficulty, QuestionType, QuizConfig, QuizData } from "@/types/quiz";
import { Type } from "@google/genai";

export const maxDuration = 60;

const ALLOWED_QUESTION_TYPES: QuestionType[] = [
  "multiple_choice",
  "true_false",
  "short_answer",
  "fill_in_the_blank",
];

const ALLOWED_DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard"];

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const MAX_BASE64_LENGTH = 14_500_000; // ~10MB raw binary
const MAX_FETCH_BYTES = 1_500_000; // 1.5MB HTML cap

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIP(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    return isPrivateOrReservedIPv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("::ffff:")) {
      return isPrivateOrReservedIPv4(normalized.slice(7));
    }
    if (
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb") ||
      normalized.startsWith("ff")
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not supported.");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    throw new Error("Local or internal network URLs are not permitted.");
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIP(host)) {
      throw new Error("Private or reserved IP addresses are not permitted.");
    }
    return parsed;
  }

  const resolved = await dns.lookup(host, { all: true });
  if (!resolved.length) {
    throw new Error("Could not resolve website hostname.");
  }
  for (const record of resolved) {
    if (isPrivateOrReservedIP(record.address)) {
      throw new Error("Website resolves to a restricted network address.");
    }
  }
  return parsed;
}

function cleanHtmlToText(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
    .replace(/<head\b[^<]*(?:(?!<\/head>)<[^<]*)*<\/head>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 18000);
}

async function fetchSafeArticleText(rawUrl: string): Promise<string> {
  let currentUrl = await assertSafeExternalUrl(rawUrl);

  for (let hop = 0; hop < 3; hop++) {
    const response = await fetch(currentUrl.toString(), {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": "QuizMaster-ContentReader/1.0",
        Accept: "text/html, text/plain;q=0.9",
      },
      signal: AbortSignal.timeout(6000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) break;
      const nextUrl = new URL(location, currentUrl);
      currentUrl = await assertSafeExternalUrl(nextUrl.toString());
      continue;
    }

    if (!response.ok) {
      return "";
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (
      !contentType.startsWith("text/") &&
      !contentType.includes("application/xhtml+xml")
    ) {
      return "";
    }

    const reader = response.body?.getReader();
    if (!reader) return "";

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (totalBytes < MAX_FETCH_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      totalBytes += value.byteLength;
    }

    try {
      await reader.cancel();
    } catch {
      // ignore cancel errors
    }

    const rawText = Buffer.concat(chunks).toString("utf8");
    return cleanHtmlToText(rawText);
  }

  return "";
}

export async function POST(req: NextRequest) {
  try {
    if (!verifyTeacherToken(req.headers.get("authorization"))) {
      return NextResponse.json(
        { error: "Teacher sign-in required to generate quizzes." },
        { status: 401 }
      );
    }

    const config: QuizConfig = await req.json();

    const topic = typeof config.topic === "string" ? config.topic.trim().slice(0, 300) : "";
    const count = Math.min(Math.max(Math.round(Number(config.questionCount) || 10), 1), 50);
    const difficulty: Difficulty = ALLOWED_DIFFICULTIES.includes(config.difficulty)
      ? config.difficulty
      : "Medium";
    const language =
      typeof config.language === "string" && config.language.trim()
        ? config.language.trim().slice(0, 60)
        : "English";

    const validatedTypes = Array.isArray(config.questionTypes)
      ? config.questionTypes.filter((t): t is QuestionType =>
          ALLOWED_QUESTION_TYPES.includes(t)
        )
      : [];
    const selectedTypes = (
      validatedTypes.length > 0 ? validatedTypes : ALLOWED_QUESTION_TYPES
    ).join(", ");

    const sourceText =
      typeof config.sourceText === "string" ? config.sourceText.trim().slice(0, 20000) : "";
    const sourceUrl =
      typeof config.sourceUrl === "string" ? config.sourceUrl.trim().slice(0, 2048) : "";
    const fileData = config.fileData;

    if (!topic && !sourceText && !sourceUrl && !fileData?.data) {
      return NextResponse.json(
        { error: "Please provide a topic, document, image, notes, or website link." },
        { status: 400 }
      );
    }

    const contentsParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    let contextSourcePrompt = "";

    // 1. Multimodal File / Image / PDF Handling
    if (fileData?.data && fileData?.mimeType) {
      if (!ALLOWED_MIME_TYPES.has(fileData.mimeType)) {
        return NextResponse.json(
          { error: "Unsupported file type. Upload a PDF, PNG, JPG, WEBP, or GIF file." },
          { status: 400 }
        );
      }
      if (fileData.data.length > MAX_BASE64_LENGTH) {
        return NextResponse.json(
          { error: "Uploaded file exceeds the 10MB limit." },
          { status: 400 }
        );
      }

      contentsParts.push({
        inlineData: {
          mimeType: fileData.mimeType,
          data: fileData.data,
        },
      });
      contextSourcePrompt += `\nA document/image file (${fileData.mimeType}${
        fileData.fileName ? `, name: ${fileData.fileName.slice(0, 120)}` : ""
      }) has been attached. Extract and base the quiz questions predominantly on its content.`;
    }

    // 2. Safe Web URL Fetching
    if (sourceUrl) {
      let validatedUrl: URL;
      try {
        validatedUrl = await assertSafeExternalUrl(sourceUrl);
      } catch (urlErr: unknown) {
        return NextResponse.json(
          {
            error:
              urlErr instanceof Error
                ? urlErr.message
                : "Please enter a valid public http or https website URL.",
          },
          { status: 400 }
        );
      }

      let fetchedArticle = "";
      try {
        fetchedArticle = await fetchSafeArticleText(validatedUrl.toString());
      } catch (err) {
        console.warn("Could not read webpage directly, using URL topic context:", err);
      }

      if (fetchedArticle) {
        contextSourcePrompt += `\nReference Website Content from (${validatedUrl.toString()}):\n"""\n${fetchedArticle}\n"""\n`;
      } else {
        contextSourcePrompt += `\nReference Website URL: ${validatedUrl.toString()}. (Note: Live page extraction was unavailable; draw on accurate domain knowledge for the topic indicated by the URL and title).`;
      }
    }

    // 3. Raw Source Text
    if (sourceText) {
      contextSourcePrompt += `\nSource Notes/Material:\n"""\n${sourceText.slice(0, 18000)}\n"""\n`;
    }

    const promptText = `
You are a master educator and examination author.
Create a clear, academically accurate educational quiz with exactly ${count} questions.

Parameters:
- Target Topic: ${topic || "General Knowledge & Subject Mastery"}
- Difficulty Level: ${difficulty} (Easy = foundational recall; Medium = conceptual application; Hard = analytical reasoning & nuance)
- Target Language: ${language}
- Question Types to include: ${selectedTypes}
${contextSourcePrompt}

Requirements:
1. Ensure the total number of questions is exactly ${count}.
2. Evenly distribute among the requested question types:
   - 'multiple_choice': Provide exactly 4 distinct options in 'options'. One option must match 'correctAnswer' verbatim.
   - 'true_false': Provide exactly ["True", "False"] in 'options'. 'correctAnswer' must be "True" or "False".
   - 'short_answer': Set 'options' to []. 'correctAnswer' should be a concise 1-3 sentence model answer.
   - 'fill_in_the_blank': Set 'options' to []. Include "____" in 'question'. 'correctAnswer' should be the key term or short phrase.
3. Every question must include a clear, concise 'explanation' clarifying why the correct answer is right.
4. The 'title' should be clear and academic (under 70 characters).
5. The 'description' should be 1 concise sentence summarizing what the quiz assesses.
6. IDs must be sequential integers: 1, 2, ..., ${count}.
`;

    contentsParts.push({ text: promptText });

    const response = await generateContentWithFailover({
      contents:
        contentsParts.length === 1 && "text" in contentsParts[0]
          ? contentsParts[0].text
          : { parts: contentsParts },
      config: {
        systemInstruction:
          "You are an expert teacher and curriculum designer. Produce strictly valid JSON matching the schema.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "A concise, clear title for the quiz.",
            },
            description: {
              type: Type.STRING,
              description: "A 1-sentence summary of what the quiz covers.",
            },
            questions: {
              type: Type.ARRAY,
              description: "The list of quiz questions.",
              items: {
                type: Type.OBJECT,
                properties: {
                  id: {
                    type: Type.INTEGER,
                    description: "Sequential question index starting at 1.",
                  },
                  type: {
                    type: Type.STRING,
                    description:
                      "One of: multiple_choice, true_false, short_answer, fill_in_the_blank",
                  },
                  question: {
                    type: Type.STRING,
                    description: "The question prompt.",
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      "4 choices for multiple_choice, ['True', 'False'] for true_false, or [] for written types.",
                  },
                  correctAnswer: {
                    type: Type.STRING,
                    description: "The exact correct answer or concise model solution.",
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "Clear educational explanation for the correct answer.",
                  },
                },
                required: ["id", "type", "question", "correctAnswer", "explanation"],
              },
            },
          },
          required: ["title", "description", "questions"],
        },
      },
    });

    const responseText = response.text;
    if (!responseText) {
      throw new Error("No response received from the quiz generator.");
    }

    const quizData: QuizData = JSON.parse(responseText.trim());

    if (!quizData.questions || !Array.isArray(quizData.questions) || quizData.questions.length === 0) {
      throw new Error("Invalid quiz structure returned.");
    }

    quizData.questions = quizData.questions.map((q, idx) => {
      const normalizedType: QuestionType = ALLOWED_QUESTION_TYPES.includes(q.type)
        ? q.type
        : "short_answer";
      return {
        ...q,
        id: idx + 1,
        type: normalizedType,
        options:
          normalizedType === "true_false"
            ? ["True", "False"]
            : Array.isArray(q.options)
            ? q.options
            : [],
      };
    });

    return NextResponse.json(quizData);
  } catch (error: unknown) {
    console.error("Quiz generation error:", error);
    const friendlyError = extractErrorMessage(error);
    return NextResponse.json(
      {
        error: friendlyError || "Failed to generate quiz. Please check your inputs and try again.",
      },
      { status: 500 }
    );
  }
}

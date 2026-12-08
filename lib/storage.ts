import { StoredQuiz, QuizResult } from "@/types/quiz";

const STORAGE_KEY = "gemini_quizmaster_quizzes";
const RESULTS_KEY = "gemini_quizmaster_results";
const MAX_STORED_QUIZZES = 25;

// Stable fixed timestamps to guarantee server/client hydration match
export const DEFAULT_SAMPLE_QUIZZES: StoredQuiz[] = [
  {
    id: "sample-cs-web",
    createdAt: 1769000000000,
    config: {
      topic: "Web Development & Modern Full-Stack Architecture",
      questionCount: 5,
      difficulty: "Medium",
      questionTypes: ["multiple_choice", "true_false", "short_answer", "fill_in_the_blank"],
      language: "English",
      timeLimit: 10,
    },
    data: {
      title: "Full-Stack Web Architecture & Performance",
      description:
        "HTTP protocols, browser rendering, JavaScript execution order, and server caching fundamentals.",
      questions: [
        {
          id: 1,
          type: "multiple_choice",
          question:
            "Which HTTP status code signifies that a requested resource has moved permanently to a new URI?",
          options: [
            "301 Moved Permanently",
            "302 Found",
            "307 Temporary Redirect",
            "308 Permanent Relocate",
          ],
          correctAnswer: "301 Moved Permanently",
          explanation:
            "HTTP 301 informs search engines and browsers to permanently update their references to the new URL.",
        },
        {
          id: 2,
          type: "true_false",
          question:
            "In standard JavaScript event loops, microtasks (such as resolved Promise callbacks) execute before macrotasks (such as setTimeout callbacks) in each tick.",
          options: ["True", "False"],
          correctAnswer: "True",
          explanation:
            "The microtask queue is exhausted at the conclusion of each macrotask before the next macrotask is dequeued.",
        },
        {
          id: 3,
          type: "fill_in_the_blank",
          question:
            "The mechanism that allows cross-origin requests by specifying which origins are permitted to access resources on the server is called ____.",
          options: [],
          correctAnswer: "CORS",
          explanation:
            "CORS (Cross-Origin Resource Sharing) is a W3C standard enforced by modern web browsers.",
        },
        {
          id: 4,
          type: "short_answer",
          question:
            "Explain the main difference between Server-Side Rendering (SSR) and Client-Side Rendering (CSR) regarding initial page load performance and SEO.",
          options: [],
          correctAnswer:
            "SSR generates full HTML on the server enabling faster initial paint and immediate SEO indexing, whereas CSR sends minimal HTML and downloads JavaScript bundles to render in the browser.",
          explanation:
            "SSR provides immediate HTML for crawlers and faster First Contentful Paint, while CSR delays initial render until scripts download and execute.",
        },
        {
          id: 5,
          type: "multiple_choice",
          question:
            "Which CSS property triggers GPU hardware acceleration and compositing without causing page reflow?",
          options: ["transform", "width", "margin-top", "top"],
          correctAnswer: "transform",
          explanation:
            "Properties like transform and opacity are handled directly on the compositor thread, avoiding layout reflow and repaint cycles.",
        },
      ],
    },
  },
  {
    id: "sample-astronomy",
    createdAt: 1769086400000,
    config: {
      topic: "Planetary Science & The Solar System",
      questionCount: 4,
      difficulty: "Easy",
      questionTypes: ["multiple_choice", "true_false", "fill_in_the_blank", "short_answer"],
      language: "English",
      timeLimit: 8,
    },
    data: {
      title: "Planetary Science & Cosmic Frontiers",
      description:
        "Planetary atmospheres, orbital mechanics, and foundational astrophysics across our solar system.",
      questions: [
        {
          id: 1,
          type: "multiple_choice",
          question:
            "Which planet in our solar system has the highest surface temperature due to an extreme runaway greenhouse effect?",
          options: ["Venus", "Mercury", "Mars", "Jupiter"],
          correctAnswer: "Venus",
          explanation:
            "Despite Mercury being closest to the Sun, Venus's dense carbon dioxide atmosphere traps intense heat, averaging ~465°C.",
        },
        {
          id: 2,
          type: "true_false",
          question:
            "The Great Red Spot on Jupiter is a colossal storm system that has persisted for hundreds of years.",
          options: ["True", "False"],
          correctAnswer: "True",
          explanation:
            "Astronomers have observed Jupiter's anticyclonic storm continuously for over 300 years.",
        },
        {
          id: 3,
          type: "fill_in_the_blank",
          question:
            "The boundary around a black hole beyond which no light or information can escape is known as the ____ horizon.",
          options: [],
          correctAnswer: "event",
          explanation:
            "The event horizon marks the threshold where gravitational escape velocity equals the speed of light.",
        },
        {
          id: 4,
          type: "short_answer",
          question: "Why does the Moon always show roughly the same face toward Earth?",
          options: [],
          correctAnswer:
            "Because it is tidally locked to Earth, meaning its orbital period matches its rotational period.",
          explanation:
            "Tidal locking synchronizes the Moon's rotation on its axis with its orbit around Earth.",
        },
      ],
    },
  },
];

export function formatDisplayDate(timestamp: number): string {
  const d = new Date(timestamp);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function getStoredQuizzes(): StoredQuiz[] {
  if (typeof window === "undefined") return DEFAULT_SAMPLE_QUIZZES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SAMPLE_QUIZZES));
      return DEFAULT_SAMPLE_QUIZZES;
    }
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as StoredQuiz[];
    }
    return DEFAULT_SAMPLE_QUIZZES;
  } catch (err) {
    console.error("Failed to load quizzes from localStorage:", err);
    return DEFAULT_SAMPLE_QUIZZES;
  }
}

let quizzesCache: StoredQuiz[] = DEFAULT_SAMPLE_QUIZZES;
let isCacheLoaded = false;
const quizListeners = new Set<() => void>();

export function subscribeQuizzes(callback: () => void) {
  quizListeners.add(callback);
  return () => {
    quizListeners.delete(callback);
  };
}

export function getQuizzesSnapshot(): StoredQuiz[] {
  if (typeof window === "undefined") return DEFAULT_SAMPLE_QUIZZES;
  if (!isCacheLoaded) {
    quizzesCache = getStoredQuizzes();
    isCacheLoaded = true;
  }
  return quizzesCache;
}

function commitQuizzes(nextQuizzes: StoredQuiz[]): StoredQuiz[] {
  quizzesCache = nextQuizzes;
  isCacheLoaded = true;
  quizListeners.forEach((listener) => listener());
  return nextQuizzes;
}

export function saveQuiz(quiz: StoredQuiz): StoredQuiz[] {
  if (typeof window === "undefined") return [];

  const sanitizedQuiz: StoredQuiz = {
    ...quiz,
    config: {
      ...quiz.config,
      fileData: undefined, // never persist heavy base64 in localStorage
    },
  };

  try {
    let current = getStoredQuizzes();
    current = [sanitizedQuiz, ...current.filter((q) => q.id !== sanitizedQuiz.id)];

    if (current.length > MAX_STORED_QUIZZES) {
      current = current.slice(0, MAX_STORED_QUIZZES);
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (quotaError) {
      console.warn("Storage quota exceeded, trimming oldest quizzes:", quotaError);
      current = current.slice(0, 5);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    }

    return commitQuizzes(current);
  } catch (err) {
    console.error("Failed to save quiz:", err);
    return getStoredQuizzes();
  }
}

export function deleteQuiz(id: string): StoredQuiz[] {
  if (typeof window === "undefined") return [];
  try {
    const current = getStoredQuizzes().filter((q) => q.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    return commitQuizzes(current);
  } catch (err) {
    console.error("Failed to delete quiz:", err);
    return getStoredQuizzes();
  }
}

export function restoreSampleQuizzes(): StoredQuiz[] {
  if (typeof window === "undefined") return DEFAULT_SAMPLE_QUIZZES;
  try {
    const existing = getStoredQuizzes();
    const existingIds = new Set(existing.map((q) => q.id));
    const missingSamples = DEFAULT_SAMPLE_QUIZZES.filter((s) => !existingIds.has(s.id));
    const merged = [...existing, ...missingSamples];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    return commitQuizzes(merged);
  } catch (err) {
    console.error("Failed to restore sample quizzes:", err);
    return getStoredQuizzes();
  }
}

export function getStoredResults(): QuizResult[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RESULTS_KEY);
    return raw ? (JSON.parse(raw) as QuizResult[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredResult(result: QuizResult): void {
  if (typeof window === "undefined") return;
  try {
    const current = getStoredResults();
    const updated = [result, ...current].slice(0, 20);
    localStorage.setItem(RESULTS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn("Could not save result to history:", err);
  }
}

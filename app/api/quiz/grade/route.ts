import { NextRequest, NextResponse } from "next/server";
import { generateContentWithFailover, extractErrorMessage } from "@/lib/gemini";
import { Question, GradedQuestion, QuizResult } from "@/types/quiz";
import { Type } from "@google/genai";

interface GradeRequest {
  quizTitle: string;
  studentName?: string;
  questions: Question[];
  userAnswers: Record<number, string>;
  timeSpentSeconds?: number;
}

export async function POST(req: NextRequest) {
  try {
    const body: GradeRequest = await req.json();
    const quizTitle =
      typeof body.quizTitle === "string" && body.quizTitle.trim()
        ? body.quizTitle.trim().slice(0, 200)
        : "Interactive Quiz";
    const studentName =
      typeof body.studentName === "string" && body.studentName.trim()
        ? body.studentName.trim().slice(0, 120)
        : "Student";
    const questions = Array.isArray(body.questions) ? body.questions.slice(0, 50) : [];
    const userAnswers =
      body.userAnswers && typeof body.userAnswers === "object" ? body.userAnswers : {};
    const timeSpentSeconds = Math.max(0, Math.round(Number(body.timeSpentSeconds) || 0));

    if (questions.length === 0) {
      return NextResponse.json(
        { error: "Questions are required for grading." },
        { status: 400 }
      );
    }

    const gradedQuestions: GradedQuestion[] = [];
    const subjectiveToGrade: Array<{
      id: number;
      question: string;
      studentAnswer: string;
      referenceAnswer: string;
      explanation: string;
    }> = [];

    // First pass: grade objective questions and exact matches, queue written answers
    for (const q of questions) {
      const rawValue = userAnswers[q.id];
      const studentAnsRaw = typeof rawValue === "string" ? rawValue.trim().slice(0, 2000) : "";

      if (q.type === "multiple_choice" || q.type === "true_false") {
        const isCorrect =
          studentAnsRaw.length > 0 &&
          studentAnsRaw.toLowerCase() === q.correctAnswer.trim().toLowerCase();

        gradedQuestions.push({
          ...q,
          userAnswer: studentAnsRaw,
          isCorrect,
          score: isCorrect ? 1 : 0,
          feedback: isCorrect
            ? q.explanation
            : studentAnsRaw.length === 0
            ? `No answer selected. ${q.explanation}`
            : q.explanation,
        });
      } else {
        if (!studentAnsRaw) {
          gradedQuestions.push({
            ...q,
            userAnswer: "",
            isCorrect: false,
            score: 0,
            feedback: `No answer provided. ${q.explanation}`,
          });
        } else if (studentAnsRaw.toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
          gradedQuestions.push({
            ...q,
            userAnswer: studentAnsRaw,
            isCorrect: true,
            score: 1,
            feedback: q.explanation,
          });
        } else {
          subjectiveToGrade.push({
            id: q.id,
            question: q.question,
            studentAnswer: studentAnsRaw,
            referenceAnswer: q.correctAnswer,
            explanation: q.explanation,
          });
        }
      }
    }

    // Semantic AI grading for written answers
    if (subjectiveToGrade.length > 0) {
      const gradingPrompt = `
You are an academic evaluator grading written student answers fairly.
Rules:
- Accept minor spelling mistakes, casing differences, synonyms, or alternative phrasing when the core concept is accurate.
- For fill_in_the_blank: accept closely equivalent terms that fit the blank.
- For short_answer: award isCorrect = true when the student captures the essential principle of the reference answer.
- Write concise, constructive 1-2 sentence feedback explaining why the answer was marked correct or what key idea was missing.

Questions to grade:
${JSON.stringify(subjectiveToGrade, null, 2)}
`;

      const geminiResponse = await generateContentWithFailover({
        contents: gradingPrompt,
        config: {
          systemInstruction:
            "You are an impartial, concise academic grader. Return strictly valid JSON matching the schema.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: {
                  type: Type.INTEGER,
                  description: "Question ID matching the input question.",
                },
                isCorrect: {
                  type: Type.BOOLEAN,
                  description: "True if the student's answer is conceptually accurate.",
                },
                feedback: {
                  type: Type.STRING,
                  description: "Concise 1-2 sentence explanation of the grading decision.",
                },
              },
              required: ["id", "isCorrect", "feedback"],
            },
          },
        },
      });

      const responseText = geminiResponse.text?.trim();
      const gradeMap = new Map<number, { isCorrect: boolean; feedback: string }>();

      if (responseText) {
        try {
          const parsed = JSON.parse(responseText) as Array<{
            id: number;
            isCorrect: boolean;
            feedback: string;
          }>;
          if (Array.isArray(parsed)) {
            for (const entry of parsed) {
              if (typeof entry?.id === "number") {
                gradeMap.set(entry.id, {
                  isCorrect: Boolean(entry.isCorrect),
                  feedback: typeof entry.feedback === "string" ? entry.feedback : "",
                });
              }
            }
          }
        } catch (parseError) {
          console.error("Failed to parse AI grading JSON:", parseError);
        }
      }

      // Guarantee every subjective question is included in gradedQuestions (never silently dropped)
      for (const item of subjectiveToGrade) {
        const originalQ = questions.find((q) => q.id === item.id);
        if (!originalQ) continue;

        const evalResult = gradeMap.get(item.id);
        const isCorrect = evalResult?.isCorrect ?? false;
        const feedback =
          evalResult?.feedback ||
          (isCorrect
            ? item.explanation
            : `Expected concept: "${item.referenceAnswer}". ${item.explanation}`);

        gradedQuestions.push({
          ...originalQ,
          userAnswer: item.studentAnswer,
          isCorrect,
          score: isCorrect ? 1 : 0,
          feedback,
        });
      }
    }

    // Preserve original question order
    const indexMap = new Map(questions.map((q, idx) => [q.id, idx]));
    gradedQuestions.sort((a, b) => (indexMap.get(a.id) ?? a.id) - (indexMap.get(b.id) ?? b.id));

    const totalQuestions = gradedQuestions.length;
    const score = gradedQuestions.reduce((acc, curr) => acc + curr.score, 0);
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

    const result: QuizResult = {
      quizTitle,
      studentName,
      score,
      totalQuestions,
      percentage,
      timeSpentSeconds,
      gradedQuestions,
      generatedAt: new Date().toISOString(),
    };

    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error("Grading error:", error);
    const friendlyError = extractErrorMessage(error);
    return NextResponse.json(
      { error: friendlyError || "Grading calculation failed." },
      { status: 500 }
    );
  }
}

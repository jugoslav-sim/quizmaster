"use client";

import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  XCircle,
  Download,
  RotateCcw,
  ArrowLeft,
  Printer,
  ChevronDown,
} from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { QuizResult, StoredQuiz } from "@/types/quiz";
import { exportResultsPDF, exportBlankExamPDF } from "@/lib/pdf";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface QuizResultsProps {
  result: QuizResult;
  quiz?: StoredQuiz;
  onRetake: () => void;
  onBackToLibrary: () => void;
}

type ReviewFilter = "missed" | "all" | "correct";

const QUESTION_TYPE_LABELS: Record<string, string> = {
  multiple_choice: "Multiple choice",
  true_false: "True / False",
  short_answer: "Short answer",
  fill_in_the_blank: "Fill in blank",
};

export function QuizResults({
  result,
  quiz,
  onRetake,
  onBackToLibrary,
}: QuizResultsProps) {
  const missedQuestions = result.gradedQuestions.filter((q) => !q.isCorrect);
  const correctQuestions = result.gradedQuestions.filter((q) => q.isCorrect);

  const [studentName, setStudentName] = useState(
    result.studentName === "Student" ? "" : result.studentName
  );
  const [filter, setFilter] = useState<ReviewFilter>(
    missedQuestions.length > 0 ? "missed" : "all"
  );
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (result.percentage >= 80 && !prefersReduced) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.65 },
        });
      } catch {
        // ignore animation failures
      }
    }
  }, [result.percentage]);

  const setExpandedState = (id: number, open: boolean) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const visibleQuestions =
    filter === "missed"
      ? missedQuestions
      : filter === "correct"
      ? correctQuestions
      : [...missedQuestions, ...correctQuestions];

  const allVisibleExpanded =
    visibleQuestions.length > 0 &&
    visibleQuestions.every((q) => expandedIds.has(q.id));

  const toggleAllVisible = () => {
    if (allVisibleExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(visibleQuestions.map((q) => q.id)));
    }
  };

  const formattedDuration = result.timeSpentSeconds
    ? `${Math.floor(result.timeSpentSeconds / 60)}m ${
        result.timeSpentSeconds % 60
      }s`
    : "Self-paced";

  const summaryTone =
    result.percentage >= 80
      ? {
          color: "text-primary",
          label: "Strong mastery",
          note:
            missedQuestions.length === 0
              ? "Every question answered accurately."
              : "Review the missed items below to close remaining gaps.",
        }
      : result.percentage >= 60
      ? {
          color: "text-amber-700 dark:text-amber-400",
          label: "Solid foundation",
          note: "Focus on the missed questions below before retaking.",
        }
      : {
          color: "text-rose-700 dark:text-rose-400",
          label: "Needs review",
          note: "Work through the missed items and explanations below.",
        };

  const handleDownloadPDF = () => {
    const updatedResult: QuizResult = {
      ...result,
      studentName: studentName.trim() || "Student",
    };
    exportResultsPDF(updatedResult, result.quizTitle);
    toast.success("Graded PDF report downloaded.");
  };

  const questionOrderMap = new Map(
    result.gradedQuestions.map((q, index) => [q.id, index + 1])
  );

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-10">
      {/* Top Return Link */}
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onBackToLibrary}
          className="text-muted-foreground hover:text-foreground -ml-2"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Quiz Library</span>
        </Button>
      </div>

      {/* Calm Botanical Score Summary */}
      <Card className="rounded-2xl border border-border ring-0 bg-card py-0">
        <CardContent className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground tabular-nums">
                Completed · {formattedDuration}
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-foreground leading-tight">
                {result.quizTitle}
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                <span className={`font-semibold ${summaryTone.color}`}>
                  {summaryTone.label}.
                </span>{" "}
                {summaryTone.note}
              </p>
            </div>

            <div className="sm:text-right shrink-0 sm:pl-6 sm:border-l sm:border-border">
              <div className="font-mono text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">
                {result.percentage}%
              </div>
              <p className="text-xs font-medium text-muted-foreground mt-1 tabular-nums">
                {result.score} of {result.totalQuestions} correct
              </p>
            </div>
          </div>

          {/* Certificate Name & Export Row */}
          <div className="pt-6 border-t border-border/70 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1 max-w-xs space-y-2">
              <Label htmlFor="certificate-name" className="text-xs">
                Name on PDF report (optional)
              </Label>
              <Input
                id="certificate-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Enter name for certificate..."
                className="h-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" onClick={handleDownloadPDF}>
                <Download className="size-4" />
                <span>Download PDF</span>
              </Button>

              <Button type="button" variant="outline" onClick={onRetake}>
                <RotateCcw className="size-4" />
                <span>Retake</span>
              </Button>

              {quiz && (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          exportBlankExamPDF(quiz.data, quiz.config);
                          toast.success("Blank exam PDF downloaded.");
                        }}
                        aria-label="Print blank exam paper"
                      />
                    }
                  >
                    <Printer className="size-4" />
                  </TooltipTrigger>
                  <TooltipContent>Print blank exam paper</TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Missed-First Question Review */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Tabs
            value={filter}
            onValueChange={(value) => setFilter(value as ReviewFilter)}
            className="self-start"
          >
            <TabsList aria-label="Filter graded questions" className="h-9 p-1">
              <TabsTrigger
                value="missed"
                className="px-3 text-xs font-medium tabular-nums cursor-pointer"
              >
                Missed ({missedQuestions.length})
              </TabsTrigger>
              <TabsTrigger
                value="all"
                className="px-3 text-xs font-medium tabular-nums cursor-pointer"
              >
                All ({result.totalQuestions})
              </TabsTrigger>
              <TabsTrigger
                value="correct"
                className="px-3 text-xs font-medium tabular-nums cursor-pointer"
              >
                Correct ({correctQuestions.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {visibleQuestions.length > 0 && (
            <button
              type="button"
              onClick={toggleAllVisible}
              className="self-start sm:self-auto text-xs font-medium text-primary hover:underline underline-offset-2 cursor-pointer"
            >
              {allVisibleExpanded
                ? "Collapse all explanations"
                : "Expand all explanations"}
            </button>
          )}
        </div>

        {visibleQuestions.length === 0 ? (
          <Card className="rounded-2xl border border-border ring-0 bg-card p-8 text-center space-y-2">
            <p className="text-sm font-medium text-foreground">
              {filter === "missed"
                ? "No missed questions — full score!"
                : "No questions in this view."}
            </p>
            {filter === "missed" && (
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                Review all {result.totalQuestions} questions
              </button>
            )}
          </Card>
        ) : (
          <div className="space-y-4">
            {visibleQuestions.map((q) => {
              const isExpanded = expandedIds.has(q.id);
              const qNumber = questionOrderMap.get(q.id) ?? q.id;
              const explanationText = q.feedback || q.explanation;

              return (
                <Card
                  key={q.id}
                  className="rounded-2xl border border-border ring-0 bg-card py-0"
                >
                  <CardContent className="p-5 sm:p-6 space-y-4">
                    {/* Unboxed Status & Question Line */}
                    <div className="space-y-2">
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            q.isCorrect
                              ? "text-primary"
                              : "text-rose-700 dark:text-rose-400"
                          }`}
                        >
                          {q.isCorrect ? (
                            <CheckCircle2 className="size-3.5 shrink-0" />
                          ) : (
                            <XCircle className="size-3.5 shrink-0" />
                          )}
                          <span>{q.isCorrect ? "Correct" : "Missed"}</span>
                        </span>
                        <span aria-hidden="true" className="text-border">
                          ·
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          Question {qNumber}
                        </span>
                        <span aria-hidden="true" className="text-border">
                          ·
                        </span>
                        <span className="text-muted-foreground">
                          {QUESTION_TYPE_LABELS[q.type] || q.type}
                        </span>
                      </div>

                      <h2 className="text-base font-semibold text-foreground leading-snug">
                        {q.question}
                      </h2>
                    </div>

                    {/* Clean Flat Answer Diff */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-border/70 text-sm">
                      <div className="space-y-1">
                        <span className="block text-xs font-medium text-muted-foreground">
                          Your answer
                        </span>
                        <p
                          className={`font-medium leading-relaxed ${
                            q.isCorrect
                              ? "text-foreground"
                              : "text-rose-800 dark:text-rose-300"
                          }`}
                        >
                          {q.userAnswer || "No answer submitted"}
                        </p>
                      </div>

                      {!q.isCorrect && (
                        <div className="space-y-1">
                          <span className="block text-xs font-medium text-muted-foreground">
                            Reference answer
                          </span>
                          <p className="font-medium text-foreground leading-relaxed">
                            {q.correctAnswer}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* shadcn Collapsible Explanation Disclosure */}
                    {explanationText && (
                      <Collapsible
                        open={isExpanded}
                        onOpenChange={(open) => setExpandedState(q.id, open)}
                        className="pt-2"
                      >
                        <CollapsibleTrigger
                          render={
                            <button
                              type="button"
                              className="text-xs font-medium text-primary hover:opacity-80 inline-flex items-center gap-1 cursor-pointer"
                            />
                          }
                        >
                          <span>
                            {isExpanded
                              ? "Hide explanation"
                              : "View explanation"}
                          </span>
                          <ChevronDown
                            className={`size-3.5 transition-transform duration-150 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <p className="mt-3 pt-3 border-t border-border/70 text-sm text-muted-foreground leading-relaxed">
                            {explanationText}
                          </p>
                        </CollapsibleContent>
                      </Collapsible>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Clock,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Loader2,
  X,
  Grid2x2,
  Check,
  Printer,
  Sun,
  Moon,
} from "lucide-react";
import { toast } from "sonner";
import { StoredQuiz, QuizResult } from "@/types/quiz";
import { exportBlankExamPDF } from "@/lib/pdf";
import { useStudyTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ActiveQuizProps {
  quiz: StoredQuiz;
  onQuizCompleted: (result: QuizResult) => void;
  onExit: () => void;
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  multiple_choice: "Multiple choice",
  true_false: "True or false",
  short_answer: "Short answer",
  fill_in_the_blank: "Fill in the blank",
};

export function ActiveQuiz({ quiz, onQuizCompleted, onExit }: ActiveQuizProps) {
  const { data, config } = quiz;
  const questions = useMemo(() => data.questions || [], [data.questions]);
  const totalQuestions = questions.length;
  const { isDark, toggleTheme } = useStudyTheme();

  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [currentStep, setCurrentStep] = useState(0);
  const [showMap, setShowMap] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  const totalMinutes = config.timeLimit || 0;
  const hasTimer = totalMinutes > 0;
  const [secondsRemaining, setSecondsRemaining] = useState(totalMinutes * 60);

  const startTimeRef = useRef<number>(0);
  const answersRef = useRef(answers);
  const submitLockRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  const submitQuizInternal = useCallback(
    async (currentAnswers: Record<number, string>, isTimeout = false) => {
      if (submitLockRef.current) return;
      submitLockRef.current = true;
      setIsSubmitting(true);
      setSubmitError("");
      setShowSubmitConfirm(false);

      const startTime = startTimeRef.current || Date.now();
      const timeSpentSeconds = Math.max(
        1,
        Math.floor((Date.now() - startTime) / 1000)
      );

      try {
        const response = await fetch("/api/quiz/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quizTitle: data.title,
            studentName: "Student",
            questions,
            userAnswers: currentAnswers,
            timeSpentSeconds,
          }),
        });

        if (!response.ok) {
          const errorData = (await response.json()) as { error?: string };
          throw new Error(
            errorData.error || "Grading failed. Please try again."
          );
        }

        const result: QuizResult = await response.json();
        result.quizId = quiz.id;
        onQuizCompleted(result);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to grade quiz.";
        setSubmitError(
          (isTimeout
            ? "Time expired, and grading encountered a network issue: "
            : "") + msg
        );
        submitLockRef.current = false;
        setIsSubmitting(false);
      }
    },
    [data.title, onQuizCompleted, questions, quiz.id]
  );

  const submitQuizRef = useRef(submitQuizInternal);
  useEffect(() => {
    submitQuizRef.current = submitQuizInternal;
  }, [submitQuizInternal]);

  useEffect(() => {
    if (!hasTimer || isSubmitting) return;

    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          submitQuizRef.current(answersRef.current, true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [hasTimer, isSubmitting]);

  const currentQ = questions[currentStep];

  const handleAnswerChange = useCallback(
    (questionId: number, answerValue: string) => {
      setAnswers((prev) => ({
        ...prev,
        [questionId]: answerValue,
      }));
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && showMap) {
        setShowMap(false);
        return;
      }

      if (showExitConfirm || showSubmitConfirm || isSubmitting || !currentQ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTextInput) return;

      if (e.key === "ArrowRight" && currentStep < totalQuestions - 1) {
        e.preventDefault();
        setCurrentStep((prev) => Math.min(totalQuestions - 1, prev + 1));
      } else if (e.key === "ArrowLeft" && currentStep > 0) {
        e.preventDefault();
        setCurrentStep((prev) => Math.max(0, prev - 1));
      } else if (currentQ.type === "multiple_choice" && currentQ.options) {
        const idx = ["1", "2", "3", "4"].indexOf(e.key);
        if (idx !== -1 && currentQ.options[idx]) {
          e.preventDefault();
          handleAnswerChange(currentQ.id, currentQ.options[idx]);
        }
      } else if (currentQ.type === "true_false") {
        if (e.key.toLowerCase() === "t") {
          e.preventDefault();
          handleAnswerChange(currentQ.id, "True");
        } else if (e.key.toLowerCase() === "f") {
          e.preventDefault();
          handleAnswerChange(currentQ.id, "False");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    currentQ,
    currentStep,
    handleAnswerChange,
    isSubmitting,
    showExitConfirm,
    showMap,
    showSubmitConfirm,
    totalQuestions,
  ]);

  const answeredCount = questions.filter(
    (q) => (answers[q.id] || "").trim().length > 0
  ).length;
  const unansweredCount = totalQuestions - answeredCount;
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const requestSubmit = () => {
    if (isSubmitting) return;
    if (unansweredCount > 0) {
      setShowSubmitConfirm(true);
      return;
    }
    submitQuizInternal(answers, false);
  };

  const jumpToFirstUnanswered = () => {
    const idx = questions.findIndex(
      (q) => !(answers[q.id] || "").trim().length
    );
    if (idx !== -1) {
      setCurrentStep(idx);
    }
    setShowSubmitConfirm(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const timerTone =
    secondsRemaining <= 60
      ? "text-rose-700 dark:text-rose-400 font-semibold"
      : secondsRemaining <= 180
      ? "text-amber-700 dark:text-amber-400 font-semibold"
      : "text-foreground font-medium";

  if (!currentQ) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-sm text-muted-foreground">
          This quiz has no questions.
        </p>
        <Button type="button" onClick={onExit}>
          Return to Library
        </Button>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background transition-colors">
      {/* Minimal Distraction-Free Top Focus Bar */}
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md border-b border-border/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="min-w-0 flex items-center gap-3">
            <h1 className="text-sm font-semibold text-foreground truncate">
              {data.title}
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 text-xs sm:text-sm">
            <span className="text-muted-foreground font-mono tabular-nums whitespace-nowrap">
              {currentStep + 1} / {totalQuestions}
            </span>

            {hasTimer && (
              <div
                aria-live="off"
                className={`inline-flex items-center gap-1.5 font-mono tabular-nums whitespace-nowrap ${timerTone}`}
              >
                <Clock className="size-3.5 shrink-0" />
                <span>{formatTime(secondsRemaining)}</span>
                {secondsRemaining <= 60 && (
                  <span className="font-sans text-[11px] uppercase tracking-wide">
                    Low
                  </span>
                )}
              </div>
            )}

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggleTheme}
                    aria-label={
                      isDark
                        ? "Switch to light sage mode"
                        : "Switch to dark forest mode"
                    }
                    className="text-muted-foreground hover:text-foreground"
                  />
                }
              >
                {isDark ? (
                  <Sun className="size-4" />
                ) : (
                  <Moon className="size-4" />
                )}
              </TooltipTrigger>
              <TooltipContent>
                {isDark ? "Light sage mode" : "Dark forest mode"}
              </TooltipContent>
            </Tooltip>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowExitConfirm(true)}
              className="text-muted-foreground hover:text-foreground px-2"
            >
              <X className="size-4" />
              <span className="hidden sm:inline">Exit</span>
            </Button>
          </div>
        </div>

        {/* shadcn Hairline Progress Indicator */}
        <Progress
          value={progressPercent}
          aria-label="Exam completion progress"
          className="w-full gap-0 [&_[data-slot=progress-track]]:h-0.5 [&_[data-slot=progress-track]]:rounded-none"
        />
      </header>

      {/* Centered Single-Question Stage */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col justify-between gap-10">
        <div className="space-y-8">
          {/* Question Header */}
          <div className="space-y-3">
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              Question {currentStep + 1} of {totalQuestions} ·{" "}
              {QUESTION_TYPE_LABELS[currentQ.type] || "Question"}
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-foreground leading-snug">
              {currentQ.question}
            </h2>
          </div>

          {/* Answer Input Area */}
          <div>
            {currentQ.type === "multiple_choice" && (
              <div
                role="radiogroup"
                aria-label="Answer options"
                className="space-y-3"
              >
                {currentQ.options?.map((option, optIdx) => {
                  const isSelected = answers[currentQ.id] === option;
                  const letter = String.fromCharCode(65 + optIdx);
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleAnswerChange(currentQ.id, option)}
                      className={`w-full text-left px-4 py-4 rounded-xl border transition-colors duration-150 flex items-start gap-3.5 cursor-pointer ${
                        isSelected
                          ? "border-primary bg-accent/60 ring-1 ring-primary/25"
                          : "border-border bg-card hover:border-primary/40 hover:bg-secondary/40"
                      }`}
                    >
                      <span
                        className={`size-6 rounded-md font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm sm:text-base text-foreground leading-relaxed flex-1">
                        {option}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentQ.type === "true_false" && (
              <div
                role="radiogroup"
                aria-label="True or False"
                className="grid grid-cols-2 gap-4"
              >
                {["True", "False"].map((tfValue) => {
                  const isSelected =
                    answers[currentQ.id]?.toLowerCase() ===
                    tfValue.toLowerCase();
                  return (
                    <button
                      key={tfValue}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleAnswerChange(currentQ.id, tfValue)}
                      className={`py-5 px-4 rounded-xl border text-center text-base font-semibold transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? "border-primary bg-accent/65 text-primary ring-1 ring-primary/25"
                          : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-secondary/40"
                      }`}
                    >
                      {tfValue}
                    </button>
                  );
                })}
              </div>
            )}

            {currentQ.type === "fill_in_the_blank" && (
              <div className="space-y-2.5">
                <Label htmlFor={`answer-${currentQ.id}`}>
                  Missing word or phrase
                </Label>
                <Input
                  id={`answer-${currentQ.id}`}
                  type="text"
                  value={answers[currentQ.id] || ""}
                  onChange={(e) =>
                    handleAnswerChange(currentQ.id, e.target.value)
                  }
                  placeholder="Type your answer..."
                  autoFocus
                  className="h-12 text-base bg-card"
                />
                <p className="text-xs text-muted-foreground">
                  Evaluated on conceptual accuracy, including close synonyms.
                </p>
              </div>
            )}

            {currentQ.type === "short_answer" && (
              <div className="space-y-2.5">
                <Label htmlFor={`answer-${currentQ.id}`}>
                  Written explanation
                </Label>
                <Textarea
                  id={`answer-${currentQ.id}`}
                  rows={4}
                  value={answers[currentQ.id] || ""}
                  onChange={(e) =>
                    handleAnswerChange(currentQ.id, e.target.value)
                  }
                  placeholder="Explain concisely in 1 to 3 sentences..."
                  autoFocus
                  className="text-sm sm:text-base bg-card leading-relaxed"
                />
                <p className="text-xs text-muted-foreground">
                  Evaluated on core understanding rather than exact wording.
                </p>
              </div>
            )}
          </div>

          {/* Grading Error Notice */}
          {submitError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-800 dark:text-rose-200 text-sm"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="size-4 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => submitQuizInternal(answers, false)}
                className="self-start sm:self-auto shrink-0"
              >
                Retry Grading
              </Button>
            </div>
          )}
        </div>

        {/* Clean Bottom Navigation & On-Demand Question Map */}
        <div className="space-y-4">
          {showMap && (
            <Card className="rounded-2xl border border-border ring-0 bg-card py-0">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground tabular-nums">
                    {answeredCount} of {totalQuestions} answered
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      exportBlankExamPDF(data, config);
                      toast.success("Blank exam paper exported to PDF.");
                    }}
                    className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Printer className="size-3.5" />
                    <span>Print blank sheet</span>
                  </button>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                  {questions.map((q, idx) => {
                    const isAnswered = (answers[q.id] || "").trim().length > 0;
                    const isCurrent = idx === currentStep;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setCurrentStep(idx);
                          setShowMap(false);
                        }}
                        aria-label={`Go to question ${idx + 1}${
                          isAnswered ? ", answered" : ", unanswered"
                        }`}
                        className={`h-9 rounded-lg font-mono text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isCurrent
                            ? "bg-primary text-primary-foreground"
                            : isAnswered
                            ? "bg-accent text-primary border border-primary/25"
                            : "bg-secondary/60 text-muted-foreground border border-border hover:border-primary/40"
                        }`}
                      >
                        <span>{idx + 1}</span>
                        {isAnswered && !isCurrent && (
                          <Check className="size-3 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {currentStep < totalQuestions - 1 && (
                  <div className="pt-2 border-t border-border/70 flex justify-end">
                    <button
                      type="button"
                      onClick={requestSubmit}
                      disabled={isSubmitting}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Finish & Submit Exam
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <div className="pt-6 border-t border-border flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={currentStep === 0 || isSubmitting}
              onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
            >
              <ArrowLeft className="size-4" />
              <span>Previous</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowMap((prev) => !prev)}
              aria-expanded={showMap}
              className="text-muted-foreground hover:text-foreground tabular-nums"
            >
              <Grid2x2 className="size-4" />
              <span>
                {answeredCount}/{totalQuestions} answered
              </span>
            </Button>

            {currentStep < totalQuestions - 1 ? (
              <Button
                type="button"
                variant="secondary"
                disabled={isSubmitting}
                onClick={() =>
                  setCurrentStep((prev) =>
                    Math.min(totalQuestions - 1, prev + 1)
                  )
                }
                className="bg-foreground text-background hover:bg-foreground/90"
              >
                <span>Next</span>
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={requestSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Grading...</span>
                  </>
                ) : (
                  <span>Submit Exam</span>
                )}
              </Button>
            )}
          </div>
        </div>
      </main>

      {/* Incomplete Submission AlertDialog */}
      <AlertDialog
        open={showSubmitConfirm}
        onOpenChange={setShowSubmitConfirm}
      >
        <AlertDialogContent className="rounded-2xl bg-card border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl font-semibold text-foreground">
              Submit with unanswered items?
            </AlertDialogTitle>
            <AlertDialogDescription>
              You have answered {answeredCount} of {totalQuestions} questions (
              {unansweredCount} remaining). Unanswered questions are marked
              incorrect.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={jumpToFirstUnanswered}>
              Review Unanswered
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => submitQuizInternal(answers, false)}
            >
              Submit Anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Exit Exam AlertDialog */}
      <AlertDialog open={showExitConfirm} onOpenChange={setShowExitConfirm}>
        <AlertDialogContent className="rounded-2xl bg-card border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl font-semibold text-foreground">
              Leave this exam?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Your current answers and timer progress will not be saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Testing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onExit}>
              Exit Exam
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

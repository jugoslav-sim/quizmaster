"use client";

import React, { useState } from "react";
import { Search, Printer, Trash2, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { StoredQuiz, Difficulty } from "@/types/quiz";
import { exportBlankExamPDF } from "@/lib/pdf";
import { formatDisplayDate } from "@/lib/storage";
import { getQuizCover } from "@/lib/quizCovers";
import { EditorialImage } from "@/components/EditorialImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

interface QuizLibraryProps {
  quizzes: StoredQuiz[];
  isTeacher: boolean;
  initialSearchQuery?: string;
  onStartQuiz: (quiz: StoredQuiz) => void;
  onCreateQuiz: () => void;
  onDeleteQuiz: (id: string) => void;
  onRestoreSamples: () => void;
}

const DIFFICULTIES = ["All", "Easy", "Medium", "Hard"] as const;

export function QuizLibrary({
  quizzes,
  isTeacher,
  initialSearchQuery = "",
  onStartQuiz,
  onCreateQuiz,
  onDeleteQuiz,
  onRestoreSamples,
}: QuizLibraryProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("All");
  const [deleteConfirmQuiz, setDeleteConfirmQuiz] = useState<StoredQuiz | null>(
    null
  );

  const filteredQuizzes = quizzes.filter((quiz) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      quiz.data.title.toLowerCase().includes(query) ||
      quiz.data.description.toLowerCase().includes(query) ||
      quiz.config.topic.toLowerCase().includes(query);

    const matchesDifficulty =
      selectedDifficulty === "All" ||
      quiz.config.difficulty === selectedDifficulty;

    return matchesSearch && matchesDifficulty;
  });

  const getDifficultyTextColor = (difficulty: Difficulty) => {
    switch (difficulty) {
      case "Easy":
        return "text-primary";
      case "Medium":
        return "text-amber-700 dark:text-amber-400";
      case "Hard":
        return "text-rose-700 dark:text-rose-400";
      default:
        return "text-muted-foreground";
    }
  };

  const hasActiveFilter =
    searchQuery.trim().length > 0 || selectedDifficulty !== "All";

  const handleExportBlank = (quiz: StoredQuiz) => {
    exportBlankExamPDF(quiz.data, quiz.config);
    toast.success(`Exported blank PDF for "${quiz.data.title}".`);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Quiz Library
          </h1>
          <p className="text-sm text-muted-foreground">
            Select an exam to begin in distraction-free focus mode, or print a
            blank paper sheet.
          </p>
        </div>

        {isTeacher && (
          <Button
            type="button"
            onClick={onCreateQuiz}
            className="self-start sm:self-auto"
          >
            <Plus className="size-4" />
            <span>Create Quiz</span>
          </Button>
        )}
      </div>

      {/* Streamlined Search & Difficulty Tabs */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            aria-hidden="true"
            className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title or topic..."
            aria-label="Search quizzes"
            className="pl-10 h-10 bg-card"
          />
        </div>

        <Tabs
          value={selectedDifficulty}
          onValueChange={(value) => setSelectedDifficulty(String(value))}
          className="self-start sm:self-auto"
        >
          <TabsList aria-label="Filter by difficulty" className="h-10 p-1">
            {DIFFICULTIES.map((diff) => (
              <TabsTrigger
                key={diff}
                value={diff}
                className="px-3 text-xs font-medium cursor-pointer"
              >
                {diff}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Quiz Grid with Auto-Matched Editorial Covers */}
      {filteredQuizzes.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredQuizzes.map((quiz) => {
            const timeLimit = quiz.config.timeLimit || 0;
            const qCount =
              quiz.data.questions?.length || quiz.config.questionCount;
            const formattedDate = formatDisplayDate(quiz.createdAt);
            const cover = getQuizCover(quiz);

            return (
              <Card
                key={quiz.id}
                className="group rounded-2xl border border-border ring-0 bg-card py-0 gap-0 overflow-hidden flex flex-col justify-between transition-colors hover:border-primary/40"
              >
                <div>
                  <EditorialImage
                    src={cover.src}
                    alt={cover.alt}
                    fallbackLabel={cover.category}
                    className="w-full aspect-video border-b border-border/70"
                    imgClassName="group-hover:scale-[1.02]"
                  />

                  <div className="p-6 space-y-3">
                    {/* Unboxed inline metadata */}
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums">
                      <span
                        className={`font-semibold ${getDifficultyTextColor(
                          quiz.config.difficulty
                        )}`}
                      >
                        {quiz.config.difficulty}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {qCount} {qCount === 1 ? "question" : "questions"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {timeLimit > 0 ? `${timeLimit} min` : "Untimed"}
                      </span>
                    </div>

                    <h2 className="font-serif text-lg font-semibold text-foreground leading-snug line-clamp-2">
                      {quiz.data.title}
                    </h2>

                    <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
                      {quiz.data.description ||
                        "Structured assessment covering core concepts."}
                    </p>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="px-6 py-4 border-t border-border/70 bg-secondary/35 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <span className="tabular-nums mr-1">{formattedDate}</span>

                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleExportBlank(quiz)}
                            aria-label={`Download blank PDF for ${quiz.data.title}`}
                            className="text-muted-foreground hover:text-foreground"
                          />
                        }
                      >
                        <Printer className="size-4" />
                      </TooltipTrigger>
                      <TooltipContent>Print blank exam PDF</TooltipContent>
                    </Tooltip>

                    {isTeacher && (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setDeleteConfirmQuiz(quiz)}
                              aria-label={`Delete ${quiz.data.title}`}
                              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            />
                          }
                        >
                          <Trash2 className="size-4" />
                        </TooltipTrigger>
                        <TooltipContent>Delete quiz</TooltipContent>
                      </Tooltip>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => onStartQuiz(quiz)}
                    className="px-4 h-9 text-sm"
                  >
                    Start Exam
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="py-16 px-6 rounded-2xl border border-border ring-0 bg-card text-center space-y-4">
          <h2 className="font-serif text-xl font-semibold text-foreground">
            {hasActiveFilter ? "No matching quizzes" : "Your library is empty"}
          </h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
            {hasActiveFilter
              ? "Try a different search term or reset the difficulty filter."
              : "Create a new assessment from your study materials or restore the starter sample quizzes."}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilter ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedDifficulty("All");
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onRestoreSamples}
                >
                  <RotateCcw className="size-4" />
                  <span>Restore Sample Quizzes</span>
                </Button>
                {isTeacher && (
                  <Button type="button" onClick={onCreateQuiz}>
                    <Plus className="size-4" />
                    <span>Create Quiz</span>
                  </Button>
                )}
              </>
            )}
          </div>
        </Card>
      )}

      {/* shadcn AlertDialog Delete Confirmation */}
      <AlertDialog
        open={Boolean(deleteConfirmQuiz)}
        onOpenChange={(open) => {
          if (!open) setDeleteConfirmQuiz(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl bg-card border border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl font-semibold text-foreground">
              Delete this quiz?
            </AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{deleteConfirmQuiz?.data.title}&rdquo; will be removed from
              your local library. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleteConfirmQuiz) {
                  onDeleteQuiz(deleteConfirmQuiz.id);
                  setDeleteConfirmQuiz(null);
                }
              }}
            >
              Delete Quiz
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

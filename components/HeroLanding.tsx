"use client";

import React, { useState, useMemo } from "react";
import {
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  FileUp,
  BookOpen,
  Printer,
  Sparkles,
} from "lucide-react";
import { StoredQuiz } from "@/types/quiz";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";

export type StudioTabPreset = "topic" | "file" | "photo" | "text" | "url";

interface HeroLandingProps {
  quizzes: StoredQuiz[];
  isTeacher: boolean;
  onSelectStudent: () => void;
  onSelectTeacher: () => void;
  onSearchLibrary: (query: string) => void;
  onStartStudioWithDraft: (draft: {
    topic?: string;
    initialTab?: StudioTabPreset;
  }) => void;
}

type PreviewModeId = "focus" | "studio" | "grading" | "pdf";

const MODE_OPTIONS: Array<{
  id: PreviewModeId;
  title: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  summary: string;
  ctaLabel: string;
  previewHeading: string;
  previewSubheading: string;
  rows: Array<{
    label: string;
    detail: string;
    value: string;
    tint: string;
  }>;
}> = [
  {
    id: "focus",
    title: "Focus Exam Mode",
    shortLabel: "Distraction-free testing",
    icon: Clock,
    summary:
      "One question on screen at a time, hairline progress tracking, optional countdown timer, and instant keyboard navigation.",
    ctaLabel: "Browse Practice Exams",
    previewHeading: "Timed Assessment",
    previewSubheading: "Keyboard shortcuts · 1–4 to answer, arrows to move",
    rows: [
      {
        label: "Question 01 · Multiple Choice",
        detail: "HTTP permanent redirect status code",
        value: "Answered",
        tint: "bg-[#FEF4D3] text-[#6B4E00] dark:bg-amber-950/50 dark:text-amber-200",
      },
      {
        label: "Question 02 · True / False",
        detail: "JavaScript microtask queue priority",
        value: "Answered",
        tint: "bg-[#D7EAF8] text-[#114366] dark:bg-sky-950/50 dark:text-sky-200",
      },
      {
        label: "Question 03 · Fill in Blank",
        detail: "Cross-origin browser access header",
        value: "In progress",
        tint: "bg-[#D5F2E3] text-[#055136] dark:bg-emerald-950/60 dark:text-emerald-200",
      },
      {
        label: "Question 04 · Short Answer",
        detail: "SSR vs CSR initial load trade-offs",
        value: "Up next",
        tint: "bg-[#F7DCE3] text-[#6E1D34] dark:bg-rose-950/50 dark:text-rose-200",
      },
    ],
  },
  {
    id: "studio",
    title: "Multimodal Studio",
    shortLabel: "Topics, PDFs, photos & links",
    icon: FileUp,
    summary:
      "Drop lecture slides, textbook diagrams, web articles, or rough notes. Smart defaults handle length, timing, and question balance.",
    ctaLabel: "Open Quiz Studio",
    previewHeading: "Quiz Creation Pipeline",
    previewSubheading: "Smart defaults · 10 questions · Medium · 10 min",
    rows: [
      {
        label: "Source Input",
        detail: "Chapter 4 Lecture Slides.pdf",
        value: "Parsed",
        tint: "bg-[#FEF4D3] text-[#6B4E00] dark:bg-amber-950/50 dark:text-amber-200",
      },
      {
        label: "Question Mix",
        detail: "MCQ, True/False, Fill-in-Blank, Short Answer",
        value: "4 formats",
        tint: "bg-[#D7EAF8] text-[#114366] dark:bg-sky-950/50 dark:text-sky-200",
      },
      {
        label: "Answer Keys",
        detail: "Concise explanations for every question",
        value: "Included",
        tint: "bg-[#D5F2E3] text-[#055136] dark:bg-emerald-950/60 dark:text-emerald-200",
      },
      {
        label: "Library Cover",
        detail: "Auto-matched editorial subject cover",
        value: "Ready",
        tint: "bg-[#F7DCE3] text-[#6E1D34] dark:bg-rose-950/50 dark:text-rose-200",
      },
    ],
  },
  {
    id: "grading",
    title: "Semantic Grading",
    shortLabel: "Concept-first review",
    icon: Sparkles,
    summary:
      "Written answers are evaluated on conceptual accuracy rather than rigid phrasing, with missed questions surfaced first.",
    ctaLabel: "Take a Sample Quiz",
    previewHeading: "Missed-First Review",
    previewSubheading: "Focus immediately on what needs reinforcement",
    rows: [
      {
        label: "Overall Mastery",
        detail: "4 of 5 questions answered accurately",
        value: "80%",
        tint: "bg-[#D5F2E3] text-[#055136] dark:bg-emerald-950/60 dark:text-emerald-200",
      },
      {
        label: "Priority Review",
        detail: "1 missed item surfaced at the top",
        value: "1 to review",
        tint: "bg-[#F7DCE3] text-[#6E1D34] dark:bg-rose-950/50 dark:text-rose-200",
      },
      {
        label: "Short Answer Evaluation",
        detail: "Matched core concept despite synonyms",
        value: "Correct",
        tint: "bg-[#D7EAF8] text-[#114366] dark:bg-sky-950/50 dark:text-sky-200",
      },
      {
        label: "Expandable Feedback",
        detail: "Clean disclosures keep review calm",
        value: "On demand",
        tint: "bg-[#FEF4D3] text-[#6B4E00] dark:bg-amber-950/50 dark:text-amber-200",
      },
    ],
  },
  {
    id: "pdf",
    title: "Printable PDFs",
    shortLabel: "Paper exams & reports",
    icon: Printer,
    summary:
      "Export clean, classroom-ready blank exam sheets directly from the library or download a named graded performance certificate.",
    ctaLabel: "Explore Printable Library",
    previewHeading: "Classroom Export Suite",
    previewSubheading: "Print-formatted typography with zero clutter",
    rows: [
      {
        label: "Blank Exam Paper",
        detail: "Clean answer lines and header block",
        value: "A4 / Letter",
        tint: "bg-[#D7EAF8] text-[#114366] dark:bg-sky-950/50 dark:text-sky-200",
      },
      {
        label: "Graded Report PDF",
        detail: "Custom student name, score & feedback",
        value: "Instant",
        tint: "bg-[#D5F2E3] text-[#055136] dark:bg-emerald-950/60 dark:text-emerald-200",
      },
      {
        label: "Question Breakdown",
        detail: "Your answer vs reference key summary",
        value: "Structured",
        tint: "bg-[#FEF4D3] text-[#6B4E00] dark:bg-amber-950/50 dark:text-amber-200",
      },
      {
        label: "Offline Archiving",
        detail: "Generated right in the browser",
        value: "Local PDF",
        tint: "bg-[#F7DCE3] text-[#6E1D34] dark:bg-rose-950/50 dark:text-rose-200",
      },
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "Add your study material",
    description:
      "Start with a topic prompt, upload a PDF or textbook photo, paste lecture notes, or share a public article link.",
    accent: "bg-[#FEF4D3] text-[#6B4E00] dark:bg-amber-950/60 dark:text-amber-200",
    caption: "Topic · PDF · Photo · Notes · Link",
  },
  {
    number: "02",
    title: "Generate a balanced exam",
    description:
      "Smart defaults assemble multiple-choice, true/false, fill-in-the-blank, and short-answer items with explanations—customize only when needed.",
    accent: "bg-[#D7EAF8] text-[#114366] dark:bg-sky-950/60 dark:text-sky-200",
    caption: "Customizable length, difficulty & timer",
  },
  {
    number: "03",
    title: "Practice in distraction-free focus mode",
    description:
      "Work through one question at a time with keyboard shortcuts, an on-demand question map, and Light or Dark Forest study themes.",
    accent: "bg-[#D5F2E3] text-[#055136] dark:bg-emerald-950/60 dark:text-emerald-200",
    caption: "Single-question stage · Keyboard driven",
  },
  {
    number: "04",
    title: "Review missed concepts & export PDF",
    description:
      "Semantic grading evaluates written understanding, prioritizes missed items first, and prints clean exam sheets or graded reports.",
    accent: "bg-[#F7DCE3] text-[#6E1D34] dark:bg-rose-950/60 dark:text-rose-200",
    caption: "Missed-first review · Instant PDF reports",
  },
];

const CHECKLIST_ITEMS = [
  "Generate balanced multi-format exams from topics, PDFs, photos, notes, or links",
  "Take timed practice sessions in a calm, single-question focus view",
  "Grade written short answers on conceptual meaning rather than exact wording",
  "Review missed questions first with clean, expandable explanations",
  "Export printable blank exam sheets and named PDF performance reports",
];

const FAQ_ITEMS = [
  {
    id: "sources",
    question: "What study materials can I turn into a quiz?",
    answer:
      "Teachers can generate assessments from five input sources: a typed topic or curriculum standard, uploaded PDF or TXT documents (up to 10MB), photos of textbook pages or diagrams, pasted lecture notes, or public web article URLs.",
  },
  {
    id: "grading",
    question: "How does semantic grading evaluate short-answer questions?",
    answer:
      "Objective items (multiple choice and true/false) are scored instantly, while written fill-in-the-blank and short-answer responses are evaluated on conceptual accuracy and key ideas—so accurate explanations in your own words earn full credit.",
  },
  {
    id: "focus",
    question: "What makes Focus Exam Mode easier on attention?",
    answer:
      "When an exam begins, the global navigation disappears so only the active question, a subtle top progress hairline, and an optional timer remain. You can answer multiple choice with keys 1–4, True/False with T/F, and step between questions with arrow keys.",
  },
  {
    id: "pdfs",
    question: "Can I print blank tests or save graded results?",
    answer:
      "Yes. Every quiz in the Library includes a one-click Print Blank Exam PDF button for classroom or offline use, and completed exams can be exported as a named PDF report summarizing your score and missed concepts.",
  },
  {
    id: "teacher",
    question: "Why is Quiz Creation Studio behind Teacher Sign In?",
    answer:
      "Keeping the authoring studio behind a server-verified passcode separates student test-taking from quiz creation and deletion, preventing accidental edits while keeping the student library open and immediate.",
  },
];

export function HeroLanding({
  quizzes,
  isTeacher,
  onSelectStudent,
  onSelectTeacher,
  onSearchLibrary,
  onStartStudioWithDraft,
}: HeroLandingProps) {
  const [smartInput, setSmartInput] = useState("");
  const [selectedMode, setSelectedMode] = useState<PreviewModeId>("focus");

  const trimmedQuery = smartInput.trim();

  const matchingQuizzesCount = useMemo(() => {
    if (!trimmedQuery) return 0;
    const q = trimmedQuery.toLowerCase();
    return quizzes.filter(
      (quiz) =>
        quiz.data.title.toLowerCase().includes(q) ||
        quiz.data.description.toLowerCase().includes(q) ||
        quiz.config.topic.toLowerCase().includes(q)
    ).length;
  }, [quizzes, trimmedQuery]);

  const handleSmartSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedQuery) {
      onSelectStudent();
      return;
    }
    if (matchingQuizzesCount > 0) {
      onSearchLibrary(trimmedQuery);
    } else {
      onStartStudioWithDraft({ topic: trimmedQuery, initialTab: "topic" });
    }
  };

  const activePreview =
    MODE_OPTIONS.find((item) => item.id === selectedMode) ?? MODE_OPTIONS[0];

  const handlePreviewCta = () => {
    if (selectedMode === "studio") {
      onSelectTeacher();
    } else {
      onSelectStudent();
    }
  };

  return (
    <main className="w-full">
      {/* Section 1: Atmospheric Sage-Mint Hero + Dual-Intent Smart Bar */}
      <section className="botanical-hero-wash border-b border-border/50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-14 pb-20 sm:pt-20 sm:pb-24 text-center space-y-8">
          <div className="space-y-4">
            <p className="text-sm font-medium text-primary">
              Structured Assessment Platform
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-foreground leading-[1.08] max-w-3xl mx-auto">
              Turn any study material into focused mastery.
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto">
              Generate balanced exams from notes, PDFs, diagrams, or links.
              Practice in timed focus mode with semantic grading — all handled.
            </p>
          </div>

          {/* Signature Centered Smart Bar */}
          <div className="max-w-xl mx-auto space-y-3">
            <form
              onSubmit={handleSmartSubmit}
              className="flex items-center gap-2 rounded-full bg-card border border-border shadow-sm p-1.5 pl-5 transition-shadow focus-within:ring-2 focus-within:ring-ring/40 focus-within:border-primary/50"
            >
              <input
                type="text"
                value={smartInput}
                onChange={(e) => setSmartInput(e.target.value)}
                placeholder="Search a quiz or enter a topic to generate..."
                aria-label="Search Quiz Library or enter a topic to create a quiz"
                className="flex-1 min-w-0 bg-transparent text-sm sm:text-base text-foreground placeholder:text-muted-foreground outline-none py-2"
              />
              <Button
                type="submit"
                size="icon-lg"
                aria-label={
                  !trimmedQuery
                    ? "Open Quiz Library"
                    : matchingQuizzesCount > 0
                    ? `Filter library for ${trimmedQuery}`
                    : `Create quiz about ${trimmedQuery}`
                }
                className="rounded-full shrink-0"
              >
                <ArrowUp className="size-4" />
              </Button>
            </form>

            {/* Live Smart Intent Feedback */}
            {trimmedQuery ? (
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {matchingQuizzesCount > 0 ? (
                  <>
                    <span className="tabular-nums">
                      {matchingQuizzesCount}{" "}
                      {matchingQuizzesCount === 1 ? "match" : "matches"} in
                      Library · Press Enter to open
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        onStartStudioWithDraft({
                          topic: trimmedQuery,
                          initialTab: "topic",
                        })
                      }
                      className="font-medium text-primary hover:underline underline-offset-2 cursor-pointer"
                    >
                      Create new quiz about &ldquo;{trimmedQuery}&rdquo;
                    </button>
                  </>
                ) : (
                  <span>
                    New topic · Press Enter to draft in{" "}
                    <span className="font-medium text-foreground">
                      Quiz Studio
                    </span>
                  </span>
                )}
              </div>
            ) : (
              /* Quick-Select Interactive Action Chips */
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onSearchLibrary("Web")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-card/90 hover:bg-card border border-border text-xs font-medium text-foreground/85 hover:text-foreground transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="size-3.5 text-primary" />
                  <span>Web Architecture</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSearchLibrary("Planetary")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-card/90 hover:bg-card border border-border text-xs font-medium text-foreground/85 hover:text-foreground transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="size-3.5 text-primary" />
                  <span>Planetary Science</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onStartStudioWithDraft({ initialTab: "file" })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-card/90 hover:bg-card border border-border text-xs font-medium text-foreground/85 hover:text-foreground transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileUp className="size-3.5 text-primary" />
                  <span>Create from PDF</span>
                </button>

                <button
                  type="button"
                  onClick={onSelectStudent}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-card/90 hover:bg-card border border-border text-xs font-medium text-foreground/85 hover:text-foreground transition-colors whitespace-nowrap tabular-nums cursor-pointer"
                >
                  <FileText className="size-3.5 text-primary" />
                  <span>
                    All Quizzes ({quizzes.length})
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Split Interactive Mode Preview ("Never stress again" rhythm) */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Editorial Intro + 2x2 Mode Selector */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-7">
            <div className="space-y-3">
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-[1.14]">
                Study without the noise.
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Every workflow in QuizMaster is pared back to what helps you
                retain material—switch modes below to preview how each step
                stays calm and structured.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-muted-foreground">
                Built for students and teachers · Select a mode
              </p>
              <div
                role="tablist"
                aria-label="Workspace mode previews"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                {MODE_OPTIONS.map((mode) => {
                  const Icon = mode.icon;
                  const isActive = mode.id === selectedMode;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedMode(mode.id)}
                      className={`text-left p-3.5 rounded-xl border transition-all duration-150 flex items-start justify-between gap-2.5 cursor-pointer ${
                        isActive
                          ? "border-primary bg-accent/60 ring-1 ring-primary/25"
                          : "border-border bg-card hover:border-primary/40 hover:bg-secondary/60"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-0.5 size-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isActive
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          <Icon className="size-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-foreground leading-snug">
                            {mode.title}
                          </div>
                          <div className="text-xs text-muted-foreground leading-snug mt-0.5">
                            {mode.shortLabel}
                          </div>
                        </div>
                      </div>

                      {isActive && (
                        <CheckCircle2 className="size-4 text-primary shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {activePreview.summary}
            </p>
          </div>

          {/* Right Column: Live Structured Preview Frame */}
          <div className="lg:col-span-7 flex">
            <Card className="w-full rounded-2xl border border-border bg-secondary/50 ring-0 py-0 flex flex-col justify-between">
              <CardContent className="p-6 sm:p-8 flex flex-col justify-between gap-6 h-full">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-primary">
                    Live workspace preview
                  </p>
                  <h3 className="font-serif text-2xl font-semibold text-foreground">
                    {activePreview.previewHeading}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    {activePreview.previewSubheading}
                  </p>
                </div>

                {/* Soft Pastel Categorized Flow Rows (Fruitful-inspired) */}
                <div className="space-y-3">
                  {activePreview.rows.map((row) => (
                    <div
                      key={row.label}
                      className="rounded-xl bg-card border border-border/80 px-4 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-medium text-muted-foreground">
                          {row.label}
                        </div>
                        <div className="text-sm font-medium text-foreground truncate">
                          {row.detail}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold font-mono tabular-nums whitespace-nowrap shrink-0 ${row.tint}`}
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex items-center justify-between gap-4">
                  <span className="text-xs text-muted-foreground">
                    {selectedMode === "studio"
                      ? isTeacher
                        ? "Teacher Studio unlocked"
                        : "Requires Teacher Sign In"
                      : `${quizzes.length} ${
                          quizzes.length === 1 ? "exam" : "exams"
                        } ready in Library`}
                  </span>
                  <Button
                    type="button"
                    onClick={handlePreviewCta}
                    className="gap-1.5"
                  >
                    <span>{activePreview.ctaLabel}</span>
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <Separator />
      </div>

      {/* Section 3: Vertical 01–04 Workflow Timeline */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Sticky Left Intro */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-[1.12]">
              It&apos;s all structured for you.{" "}
              <span className="text-muted-foreground font-normal">
                Set your source, and start practicing.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Four clear stages from raw lecture materials to confident exam
              readiness—no cluttered dashboards or complex configuration.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Button type="button" size="lg" onClick={onSelectStudent}>
                Open Quiz Library
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={onSelectTeacher}
              >
                {isTeacher ? "Create Quiz" : "Teacher Studio"}
              </Button>
            </div>
          </div>

          {/* Right Vertical Numbered Emerald Timeline */}
          <div className="lg:col-span-7 relative">
            <div
              aria-hidden="true"
              className="absolute left-5 top-6 bottom-6 w-px bg-emerald-brand/35"
            />

            <ol className="space-y-8">
              {WORKFLOW_STEPS.map((step) => (
                <li
                  key={step.number}
                  className="relative pl-14 sm:pl-16"
                >
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-5 size-10 rounded-full bg-accent border border-emerald-brand/40 text-primary font-mono text-xs font-semibold tabular-nums flex items-center justify-center"
                  >
                    {step.number}
                  </span>

                  <div className="rounded-2xl bg-card border border-border p-6 space-y-3 transition-colors hover:border-primary/35">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-xl font-semibold text-foreground">
                        {step.title}
                      </h3>
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-md ${step.accent}`}
                      >
                        {step.caption}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Section 4: Atmospheric Mint-Sage Checklist CTA Band */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-20 sm:pb-24">
        <div className="botanical-cta-wash rounded-3xl border border-border/70 px-6 py-14 sm:px-12 sm:py-16 text-center space-y-8">
          <div className="space-y-3 max-w-xl mx-auto">
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
              Build lasting recall. Start studying calmly.
            </h2>
            <p className="text-sm text-muted-foreground">
              ~30 seconds to generate an assessment · Zero distractions during
              testing
            </p>
          </div>

          <Card className="max-w-lg mx-auto rounded-2xl border border-border bg-card ring-0 shadow-sm py-0 text-left">
            <CardContent className="p-6 sm:p-8 space-y-6">
              <ul className="space-y-3.5">
                {CHECKLIST_ITEMS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-sm text-foreground leading-relaxed"
                  >
                    <span className="mt-0.5 size-5 rounded-full bg-accent text-primary flex items-center justify-center shrink-0">
                      <Check className="size-3 stroke-[2.75]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2.5 pt-1">
                <Button
                  type="button"
                  size="lg"
                  onClick={onSelectStudent}
                  className="w-full"
                >
                  Browse Quiz Library
                </Button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={onSelectTeacher}
                    className="text-xs font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                  >
                    {isTeacher
                      ? "Or open Teacher Quiz Studio"
                      : "Teaching a class? Sign in to author quizzes"}
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Section 5: Clean FAQ Accordion */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-20 sm:pb-24 space-y-8">
        <div className="text-center space-y-2">
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Frequently asked questions
          </h2>
          <p className="text-sm text-muted-foreground">
            Everything you need to know about creating, taking, and printing
            assessments.
          </p>
        </div>

        <Accordion
          defaultValue={["sources"]}
          className="space-y-3"
        >
          {FAQ_ITEMS.map((item) => (
            <AccordionItem
              key={item.id}
              value={item.id}
              className="rounded-xl border border-border bg-card px-5 not-last:border-b"
            >
              <AccordionTrigger className="py-4 text-sm sm:text-base font-medium text-foreground hover:no-underline hover:text-primary cursor-pointer">
                {item.question}
              </AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-4">
                {item.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </main>
  );
}

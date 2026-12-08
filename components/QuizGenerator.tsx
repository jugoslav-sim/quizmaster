"use client";

import React, { useState, useRef } from "react";
import {
  FileUp,
  Image as ImageIcon,
  FileText,
  Globe,
  BookOpen,
  Check,
  AlertCircle,
  Loader2,
  Trash2,
  ChevronDown,
  ArrowLeft,
} from "lucide-react";
import { QuizConfig, QuizData, QuestionType, Difficulty } from "@/types/quiz";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

type TabType = "topic" | "file" | "photo" | "text" | "url";

interface QuizGeneratorProps {
  teacherToken: string | null;
  initialTopic?: string;
  initialTab?: TabType;
  onQuizGenerated: (quizData: QuizData, config: QuizConfig) => void;
  onAuthExpired: () => void;
  onCancel: () => void;
}

interface UploadedFile {
  mimeType: string;
  data: string;
  fileName: string;
}

const SOURCE_TABS: Array<{
  id: TabType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "topic", label: "Topic", icon: BookOpen },
  { id: "file", label: "PDF / Doc", icon: FileUp },
  { id: "photo", label: "Photo", icon: ImageIcon },
  { id: "text", label: "Notes", icon: FileText },
  { id: "url", label: "Link", icon: Globe },
];

const QUESTION_TYPE_OPTIONS: Array<{
  type: QuestionType;
  label: string;
  desc: string;
}> = [
  { type: "multiple_choice", label: "Multiple Choice", desc: "4 answer options" },
  { type: "true_false", label: "True / False", desc: "Binary statement" },
  { type: "short_answer", label: "Short Answer", desc: "Written concept check" },
  { type: "fill_in_the_blank", label: "Fill in Blank", desc: "Key term recall" },
];

const TOPIC_IDEAS = [
  "Organic Chemistry & Functional Groups",
  "Microeconomics: Supply & Elasticity",
  "Data Structures: Trees & Hash Maps",
];

export function QuizGenerator({
  teacherToken,
  initialTopic = "",
  initialTab = "topic",
  onQuizGenerated,
  onAuthExpired,
  onCancel,
}: QuizGeneratorProps) {
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [topic, setTopic] = useState(initialTopic);
  const [sourceText, setSourceText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");

  const [docFile, setDocFile] = useState<UploadedFile | null>(null);
  const [photoFile, setPhotoFile] = useState<UploadedFile | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [questionCount, setQuestionCount] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [language, setLanguage] = useState("English");
  const [timeLimit, setTimeLimit] = useState<number>(10);
  const [questionTypes, setQuestionTypes] = useState<QuestionType[]>([
    "multiple_choice",
    "true_false",
    "short_answer",
    "fill_in_the_blank",
  ]);

  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const toggleQuestionType = (type: QuestionType) => {
    if (questionTypes.includes(type)) {
      if (questionTypes.length === 1) return;
      setQuestionTypes(questionTypes.filter((t) => t !== type));
    } else {
      setQuestionTypes([...questionTypes, type]);
    }
  };

  const processSelectedFile = (file: File, target: "doc" | "photo") => {
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage(
        "File exceeds the 10MB limit. Please choose a smaller file."
      );
      return;
    }

    setErrorMessage("");
    const reader = new FileReader();

    if (target === "photo") {
      if (!file.type.startsWith("image/")) {
        setErrorMessage("Please upload an image file (JPG, PNG, or WEBP).");
        return;
      }
      reader.onload = () => {
        const resultStr = reader.result as string;
        const base64String = resultStr.split(",")[1];
        setPhotoFile({
          mimeType: file.type,
          data: base64String,
          fileName: file.name,
        });
        setPhotoPreviewUrl(resultStr);
        if (!topic.trim()) {
          setTopic(file.name.replace(/\.[^/.]+$/, ""));
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    if (file.type === "application/pdf") {
      reader.onload = () => {
        const base64String = (reader.result as string).split(",")[1];
        setDocFile({
          mimeType: "application/pdf",
          data: base64String,
          fileName: file.name,
        });
        if (!topic.trim()) {
          setTopic(file.name.replace(/\.[^/.]+$/, ""));
        }
      };
      reader.readAsDataURL(file);
    } else if (file.type === "text/plain") {
      reader.onload = () => {
        setSourceText(reader.result as string);
        setDocFile(null);
        if (!topic.trim()) {
          setTopic(file.name.replace(/\.[^/.]+$/, ""));
        }
        setActiveTab("text");
      };
      reader.readAsText(file);
    } else {
      setErrorMessage(
        "Unsupported document format. Please upload a PDF or TXT file."
      );
    }
  };

  const handleDrop = (e: React.DragEvent, target: "doc" | "photo") => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      processSelectedFile(droppedFile, target);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!teacherToken) {
      onAuthExpired();
      return;
    }

    if (activeTab === "topic" && !topic.trim()) {
      setErrorMessage("Enter a subject or topic to generate a quiz.");
      return;
    }
    if (activeTab === "url" && !sourceUrl.trim()) {
      setErrorMessage("Enter a public webpage or article URL.");
      return;
    }
    if (activeTab === "text" && !sourceText.trim()) {
      setErrorMessage("Paste or type your study notes first.");
      return;
    }
    if (activeTab === "file" && !docFile) {
      setErrorMessage("Upload a PDF or TXT document before generating.");
      return;
    }
    if (activeTab === "photo" && !photoFile) {
      setErrorMessage("Upload a photo or diagram before generating.");
      return;
    }

    setLoading(true);
    setLoadingStep("Analyzing source material...");

    const timer1 = setTimeout(() => {
      setLoadingStep("Drafting balanced assessment questions...");
    }, 2200);
    const timer2 = setTimeout(() => {
      setLoadingStep("Preparing answer keys and explanations...");
    }, 5500);

    const activeFile =
      activeTab === "file" ? docFile : activeTab === "photo" ? photoFile : null;

    const config: QuizConfig = {
      topic: topic.trim() || "Curriculum Assessment",
      questionCount: Math.min(Math.max(Number(questionCount) || 10, 1), 50),
      difficulty,
      questionTypes,
      language: language.trim() || "English",
      timeLimit: Math.max(0, Number(timeLimit) || 0),
      sourceText: activeTab === "text" ? sourceText : undefined,
      sourceUrl: activeTab === "url" ? sourceUrl : undefined,
      fileData: activeFile || undefined,
    };

    try {
      const response = await fetch("/api/quiz/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${teacherToken}`,
        },
        body: JSON.stringify(config),
      });

      if (response.status === 401) {
        setErrorMessage("Your teacher session expired. Please sign in again.");
        onAuthExpired();
        return;
      }

      if (!response.ok) {
        const errorData = (await response.json()) as { error?: string };
        throw new Error(
          errorData.error || `Generation failed (${response.status}).`
        );
      }

      const quizData: QuizData = await response.json();
      onQuizGenerated(quizData, config);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to generate quiz. Please verify your inputs.";
      setErrorMessage(msg);
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setLoading(false);
    }
  };

  const formatSummary =
    questionTypes.length === 4
      ? "All 4 formats"
      : `${questionTypes.length} ${
          questionTypes.length === 1 ? "format" : "formats"
        }`;

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Create Quiz
          </h1>
          <p className="text-sm text-muted-foreground">
            Provide a source below. Smart test defaults are ready—expand
            settings only if needed.
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="self-start sm:self-auto text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Library</span>
        </Button>
      </div>

      <form onSubmit={handleGenerate} className="space-y-6">
        <Card className="rounded-2xl border border-border ring-0 bg-card py-0">
          <CardContent className="p-6 sm:p-8 space-y-6">
            {/* Source Method Tabs */}
            <div className="space-y-2.5">
              <span className="block text-sm font-semibold text-foreground">
                Source material
              </span>
              <Tabs
                value={activeTab}
                onValueChange={(value) => {
                  setActiveTab(value as TabType);
                  setErrorMessage("");
                }}
              >
                <TabsList
                  aria-label="Source material type"
                  className="grid w-full grid-cols-2 sm:grid-cols-5 h-auto p-1 gap-1"
                >
                  {SOURCE_TABS.map(({ id, label, icon: Icon }) => (
                    <TabsTrigger
                      key={id}
                      value={id}
                      className="py-2 px-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Icon className="size-3.5 shrink-0" />
                      <span>{label}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            {/* Active Source Input */}
            <div>
              {activeTab === "topic" && (
                <div className="space-y-3">
                  <Label htmlFor="quiz-topic">Subject or concept</Label>
                  <Input
                    id="quiz-topic"
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., Cellular Respiration & ATP Synthesis, American Civil War..."
                    className="h-11"
                  />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
                    <span>Examples:</span>
                    {TOPIC_IDEAS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTopic(preset)}
                        className="text-primary hover:underline underline-offset-2 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "file" && (
                <div className="space-y-4">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => handleDrop(e, "doc")}
                    className={`border border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? "border-primary bg-accent/60"
                        : docFile
                        ? "border-primary/60 bg-accent/40"
                        : "border-input hover:border-primary/50 bg-secondary/40"
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) processSelectedFile(file, "doc");
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    {docFile ? (
                      <div className="space-y-2">
                        <p className="text-sm font-semibold text-foreground">
                          {docFile.fileName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          PDF ready for question extraction
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDocFile(null);
                          }}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                          <span>Remove file</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <FileUp className="size-6 text-primary mx-auto" />
                        <p className="text-sm font-medium text-foreground">
                          Drop a PDF or TXT document here, or click to browse
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Up to 10MB (lecture slides, chapters, study guides)
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="doc-focus">Focus title (optional)</Label>
                    <Input
                      id="doc-focus"
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g., Chapter 4 Key Concepts"
                      className="h-10"
                    />
                  </div>
                </div>
              )}

              {activeTab === "photo" && (
                <div className="space-y-4">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => photoInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        photoInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => handleDrop(e, "photo")}
                    className={`border border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? "border-primary bg-accent/60"
                        : photoPreviewUrl
                        ? "border-primary/60 bg-accent/40"
                        : "border-input hover:border-primary/50 bg-secondary/40"
                    }`}
                  >
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) processSelectedFile(file, "photo");
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                    {photoPreviewUrl && photoFile ? (
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-44 h-28 rounded-lg overflow-hidden border border-border bg-card">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photoPreviewUrl}
                            alt="Uploaded study material preview"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          {photoFile.fileName}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPhotoFile(null);
                            setPhotoPreviewUrl(null);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                          <span>Remove image</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <ImageIcon className="size-6 text-primary mx-auto" />
                        <p className="text-sm font-medium text-foreground">
                          Drop a textbook photo, diagram, or whiteboard image
                        </p>
                        <p className="text-xs text-muted-foreground">
                          JPG, PNG, or WEBP up to 10MB
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="photo-focus">Image focus (optional)</Label>
                    <Input
                      id="photo-focus"
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g., Focus on the Krebs Cycle diagram"
                      className="h-10"
                    />
                  </div>
                </div>
              )}

              {activeTab === "text" && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="study-notes">
                      Study notes or lecture text
                    </Label>
                    <span className="text-xs text-muted-foreground font-mono tabular-nums">
                      {sourceText.length.toLocaleString()} chars
                    </span>
                  </div>
                  <Textarea
                    id="study-notes"
                    rows={6}
                    value={sourceText}
                    onChange={(e) => setSourceText(e.target.value)}
                    placeholder="Paste lecture notes, excerpts, or summaries..."
                    className="leading-relaxed"
                  />
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setSourceText(
                          "Photosynthesis is the biological process used by plants, algae, and cyanobacteria to convert light energy into chemical energy stored in glucose. The process takes place in the chloroplasts using chlorophyll pigments. The equation is 6CO2 + 6H2O + light -> C6H12O6 + 6O2. The reaction consists of two main stages: light-dependent reactions occurring in the thylakoid membranes (producing ATP and NADPH) and the light-independent Calvin cycle in the stroma (fixing CO2 into sugars)."
                        );
                        setTopic("Cellular Photosynthesis & Calvin Cycle");
                      }}
                      className="text-xs font-medium text-primary hover:underline underline-offset-2 cursor-pointer"
                    >
                      Insert sample biology notes
                    </button>
                  </div>
                </div>
              )}

              {activeTab === "url" && (
                <div className="space-y-2.5">
                  <Label htmlFor="source-url">Article or webpage URL</Label>
                  <Input
                    id="source-url"
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://en.wikipedia.org/wiki/Quantum_computing"
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">
                    Public http and https articles are read on the server to
                    craft relevant questions.
                  </p>
                </div>
              )}
            </div>

            <Separator />

            {/* Progressive Disclosure: Smart Defaults Summary + shadcn Collapsible Settings */}
            <Collapsible
              open={showAdvanced}
              onOpenChange={setShowAdvanced}
              className="space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs sm:text-sm text-muted-foreground tabular-nums">
                  <span className="font-medium text-foreground">Defaults:</span>{" "}
                  {questionCount}{" "}
                  {questionCount === 1 ? "question" : "questions"} ·{" "}
                  {difficulty} ·{" "}
                  {timeLimit > 0 ? `${timeLimit} min` : "Untimed"} ·{" "}
                  {language || "English"} · {formatSummary}
                </div>

                <CollapsibleTrigger
                  render={
                    <button
                      type="button"
                      className="self-start sm:self-auto text-sm font-medium text-primary hover:opacity-80 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    />
                  }
                >
                  <span>
                    {showAdvanced ? "Hide settings" : "Customize settings"}
                  </span>
                  <ChevronDown
                    className={`size-4 transition-transform duration-150 ${
                      showAdvanced ? "rotate-180" : ""
                    }`}
                  />
                </CollapsibleTrigger>
              </div>

              <CollapsibleContent className="pt-2 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="param-count" className="text-xs">
                      Questions (1–50)
                    </Label>
                    <Input
                      id="param-count"
                      type="number"
                      min={1}
                      max={50}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value))}
                      className="font-mono tabular-nums h-9"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="param-difficulty" className="text-xs">
                      Difficulty
                    </Label>
                    <Select
                      value={difficulty}
                      onValueChange={(value) => {
                        if (value) setDifficulty(value as Difficulty);
                      }}
                    >
                      <SelectTrigger
                        id="param-difficulty"
                        className="w-full h-9 bg-background"
                      >
                        <SelectValue placeholder="Difficulty" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Easy">Easy</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="Hard">Hard</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="param-time" className="text-xs">
                      Time limit (min, 0 = untimed)
                    </Label>
                    <Input
                      id="param-time"
                      type="number"
                      min={0}
                      max={180}
                      value={timeLimit}
                      onChange={(e) => setTimeLimit(Number(e.target.value))}
                      className="font-mono tabular-nums h-9"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="param-language" className="text-xs">
                      Language
                    </Label>
                    <Input
                      id="param-language"
                      type="text"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      placeholder="English"
                      className="h-9"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="block text-xs font-medium text-foreground">
                    Question formats
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {QUESTION_TYPE_OPTIONS.map((item) => {
                      const isSelected = questionTypes.includes(item.type);
                      return (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => toggleQuestionType(item.type)}
                          aria-pressed={isSelected}
                          className={`px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                            isSelected
                              ? "border-primary bg-accent/60"
                              : "border-border hover:border-primary/40 bg-background"
                          }`}
                        >
                          <div>
                            <div className="text-sm font-medium text-foreground">
                              {item.label}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {item.desc}
                            </div>
                          </div>
                          <div
                            className={`size-4 rounded flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "bg-primary text-primary-foreground"
                                : "border border-input"
                            }`}
                          >
                            {isSelected && (
                              <Check className="size-3 stroke-[3]" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </CardContent>
        </Card>

        {/* Error Notice */}
        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-800 dark:text-rose-200 text-sm"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="size-4 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
            <Button
              type="submit"
              variant="destructive"
              size="sm"
              className="self-start sm:self-auto shrink-0"
            >
              Try Again
            </Button>
          </div>
        )}

        {/* Primary Action */}
        <div>
          {loading ? (
            <Card className="p-5 rounded-xl bg-card border border-border ring-0 flex flex-row items-center justify-center gap-3 text-sm text-foreground">
              <Loader2 className="size-4 text-primary animate-spin shrink-0" />
              <span>{loadingStep}</span>
            </Card>
          ) : (
            <Button type="submit" size="lg" className="w-full h-12 text-sm">
              Generate Quiz
            </Button>
          )}
        </div>
      </form>
    </main>
  );
}

"use client";

import React, { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { HeroLanding, StudioTabPreset } from "@/components/HeroLanding";
import { TeacherAuthModal } from "@/components/TeacherAuthModal";
import { QuizGenerator } from "@/components/QuizGenerator";
import { QuizLibrary } from "@/components/QuizLibrary";
import { ActiveQuiz } from "@/components/ActiveQuiz";
import { QuizResults } from "@/components/QuizResults";
import { StoredQuiz, QuizData, QuizConfig, QuizResult } from "@/types/quiz";
import {
  saveQuiz,
  deleteQuiz,
  restoreSampleQuizzes,
  saveStoredResult,
  subscribeQuizzes,
  getQuizzesSnapshot,
  DEFAULT_SAMPLE_QUIZZES,
} from "@/lib/storage";

interface StudioDraft {
  topic?: string;
  initialTab?: StudioTabPreset;
}

export default function HomePage() {
  const [currentView, setCurrentView] = useState<
    "landing" | "library" | "generator" | "taking" | "results"
  >("landing");

  // Server-issued teacher Bearer token held strictly in memory
  const [teacherToken, setTeacherToken] = useState<string | null>(null);
  const isTeacher = Boolean(teacherToken);

  const quizzes = useSyncExternalStore(
    subscribeQuizzes,
    getQuizzesSnapshot,
    () => DEFAULT_SAMPLE_QUIZZES
  );

  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<StoredQuiz | null>(null);
  const [currentResult, setCurrentResult] = useState<QuizResult | null>(null);
  const [libraryInitialQuery, setLibraryInitialQuery] = useState("");
  const [studioDraft, setStudioDraft] = useState<StudioDraft | null>(null);

  const handleTeacherSuccess = (token: string) => {
    setTeacherToken(token);
    setIsTeacherModalOpen(false);
    setCurrentView("generator");
  };

  const handleTeacherLogout = () => {
    setTeacherToken(null);
    toast.info("Signed out of Teacher Studio.");
    if (currentView === "generator") {
      setCurrentView("library");
    }
  };

  const handleAuthExpired = () => {
    setTeacherToken(null);
    setIsTeacherModalOpen(true);
  };

  const handleSelectStudent = () => {
    setLibraryInitialQuery("");
    setCurrentView("library");
  };

  const handleSearchLibrary = (query: string) => {
    setLibraryInitialQuery(query);
    setCurrentView("library");
  };

  const handleSelectTeacher = () => {
    setStudioDraft(null);
    if (isTeacher) {
      setCurrentView("generator");
    } else {
      setIsTeacherModalOpen(true);
    }
  };

  const handleStartStudioWithDraft = (draft: StudioDraft) => {
    setStudioDraft(draft);
    if (isTeacher) {
      setCurrentView("generator");
    } else {
      setIsTeacherModalOpen(true);
    }
  };

  const handleNavigate = (view: "landing" | "library" | "generator") => {
    if (view === "generator" && !isTeacher) {
      setStudioDraft(null);
      setIsTeacherModalOpen(true);
      return;
    }
    if (view === "library") {
      setLibraryInitialQuery("");
    }
    setCurrentView(view);
  };

  const handleQuizGenerated = (quizData: QuizData, config: QuizConfig) => {
    const newStoredQuiz: StoredQuiz = {
      id: "quiz_" + Date.now(),
      createdAt: Date.now(),
      config,
      data: quizData,
    };

    saveQuiz(newStoredQuiz);
    setActiveQuiz(newStoredQuiz);
    setStudioDraft(null);
    setLibraryInitialQuery("");
    setCurrentView("library");
    toast.success(`"${quizData.title}" added to your Quiz Library.`);
  };

  const handleStartQuiz = (quiz: StoredQuiz) => {
    setActiveQuiz(quiz);
    setCurrentView("taking");
  };

  const handleDeleteQuiz = (id: string) => {
    deleteQuiz(id);
    if (activeQuiz?.id === id) {
      setActiveQuiz(null);
    }
    toast.success("Quiz removed from local library.");
  };

  const handleRestoreSamples = () => {
    restoreSampleQuizzes();
    toast.success("Sample quizzes restored.");
  };

  const handleQuizCompleted = (result: QuizResult) => {
    saveStoredResult(result);
    setCurrentResult(result);
    setCurrentView("results");
  };

  const handleRetake = () => {
    if (activeQuiz) {
      setCurrentView("taking");
    } else {
      setCurrentView("library");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground transition-colors">
      {/* Hide global navbar during distraction-free focus exam */}
      {currentView !== "taking" && (
        <Navbar
          isTeacher={isTeacher}
          onOpenTeacherLogin={() => {
            setStudioDraft(null);
            setIsTeacherModalOpen(true);
          }}
          onTeacherLogout={handleTeacherLogout}
          currentView={currentView}
          onNavigate={handleNavigate}
        />
      )}

      {/* Main View Router */}
      <div className="flex-1">
        {currentView === "landing" && (
          <HeroLanding
            quizzes={quizzes}
            isTeacher={isTeacher}
            onSelectStudent={handleSelectStudent}
            onSelectTeacher={handleSelectTeacher}
            onSearchLibrary={handleSearchLibrary}
            onStartStudioWithDraft={handleStartStudioWithDraft}
          />
        )}

        {currentView === "library" && (
          <QuizLibrary
            key={libraryInitialQuery}
            quizzes={quizzes}
            isTeacher={isTeacher}
            initialSearchQuery={libraryInitialQuery}
            onStartQuiz={handleStartQuiz}
            onCreateQuiz={handleSelectTeacher}
            onDeleteQuiz={handleDeleteQuiz}
            onRestoreSamples={handleRestoreSamples}
          />
        )}

        {currentView === "generator" && (
          <QuizGenerator
            key={`${studioDraft?.initialTab ?? "topic"}-${studioDraft?.topic ?? ""}`}
            teacherToken={teacherToken}
            initialTopic={studioDraft?.topic}
            initialTab={studioDraft?.initialTab}
            onQuizGenerated={handleQuizGenerated}
            onAuthExpired={handleAuthExpired}
            onCancel={() => {
              setStudioDraft(null);
              setCurrentView("library");
            }}
          />
        )}

        {currentView === "taking" && activeQuiz && (
          <ActiveQuiz
            quiz={activeQuiz}
            onQuizCompleted={handleQuizCompleted}
            onExit={() => setCurrentView("library")}
          />
        )}

        {currentView === "results" && currentResult && (
          <QuizResults
            result={currentResult}
            quiz={activeQuiz || undefined}
            onRetake={handleRetake}
            onBackToLibrary={() => setCurrentView("library")}
          />
        )}
      </div>

      {/* Teacher Authentication Dialog */}
      <TeacherAuthModal
        isOpen={isTeacherModalOpen}
        onClose={() => setIsTeacherModalOpen(false)}
        onSuccess={handleTeacherSuccess}
      />

      {/* Quiet Botanical Editorial Footer */}
      {currentView !== "taking" && (
        <footer className="mt-auto border-t border-border bg-secondary/35 py-7 text-xs text-muted-foreground">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span className="font-medium text-foreground">
              QuizMaster · Structured Curriculum Assessment
            </span>
            <span>Timed Practice · Semantic Grading · Printable PDFs</span>
          </div>
        </footer>
      )}
    </div>
  );
}

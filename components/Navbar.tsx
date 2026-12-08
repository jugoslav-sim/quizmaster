"use client";

import React from "react";
import { Sun, Moon } from "lucide-react";
import { useStudyTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NavbarProps {
  isTeacher: boolean;
  onOpenTeacherLogin: () => void;
  onTeacherLogout: () => void;
  currentView: "landing" | "library" | "generator" | "taking" | "results";
  onNavigate: (view: "landing" | "library" | "generator") => void;
}

export function Navbar({
  isTeacher,
  onOpenTeacherLogin,
  onTeacherLogout,
  currentView,
  onNavigate,
}: NavbarProps) {
  const { isDark, toggleTheme } = useStudyTheme();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/90 backdrop-blur-md transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate("landing")}
          className="font-serif text-xl font-semibold tracking-tight text-foreground hover:text-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          QuizMaster
        </button>

        {/* Zone 2: Clean Primary Navigation Links */}
        <nav
          aria-label="Primary"
          className="flex items-center gap-5 sm:gap-7 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onNavigate("landing")}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === "landing"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Overview
          </button>

          <button
            type="button"
            onClick={() => onNavigate("library")}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === "library" || currentView === "results"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Library
          </button>

          {isTeacher && (
            <button
              type="button"
              onClick={() => onNavigate("generator")}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === "generator"
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              Create Quiz
            </button>
          )}
        </nav>

        {/* Zone 3: Study Theme Toggle + Single Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={toggleTheme}
                  aria-label={
                    isDark
                      ? "Switch to light sage mode"
                      : "Switch to dark forest study mode"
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

          {isTeacher ? (
            <Button
              type="button"
              variant="outline"
              onClick={onTeacherLogout}
              className="whitespace-nowrap shrink-0"
            >
              Sign Out
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              onClick={onOpenTeacherLogin}
              className="whitespace-nowrap shrink-0"
            >
              Teacher Sign In
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

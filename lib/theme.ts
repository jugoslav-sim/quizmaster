"use client";

import React, { useSyncExternalStore, useEffect } from "react";

export type StudyTheme = "light" | "dark";

const THEME_STORAGE_KEY = "quizmaster_theme";
const listeners = new Set<() => void>();
let currentTheme: StudyTheme = "light";
let initialized = false;

function readInitialTheme(): StudyTheme {
  if (typeof window === "undefined") return "light";
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") {
      return stored;
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function subscribeTheme(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

function getThemeSnapshot(): StudyTheme {
  if (typeof window === "undefined") return "light";
  if (!initialized) {
    currentTheme = readInitialTheme();
    initialized = true;
  }
  return currentTheme;
}

export function setStudyTheme(next: StudyTheme) {
  currentTheme = next;
  initialized = true;
  if (typeof window !== "undefined") {
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage quota failures
    }
  }
  listeners.forEach((l) => l());
}

export function toggleStudyTheme() {
  const active = getThemeSnapshot();
  setStudyTheme(active === "dark" ? "light" : "dark");
}

export function useStudyTheme() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    () => "light" as StudyTheme
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return {
    theme,
    isDark: theme === "dark",
    toggleTheme: toggleStudyTheme,
  };
}

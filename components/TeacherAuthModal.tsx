"use client";

import React, { useState, useEffect } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TeacherAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string) => void;
}

export function TeacherAuthModal({
  isOpen,
  onClose,
  onSuccess,
}: TeacherAuthModalProps) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {isOpen && <TeacherAuthDialogBody onClose={onClose} onSuccess={onSuccess} />}
    </Dialog>
  );
}

function TeacherAuthDialogBody({
  onClose,
  onSuccess,
}: Omit<TeacherAuthModalProps, "isOpen">) {
  const [passcode, setPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [checkingMode, setCheckingMode] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/teacher")
      .then((res) => res.json())
      .then((data: { requiresSetup?: boolean }) => {
        if (!cancelled) {
          setRequiresSetup(Boolean(data.requiresSetup));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Unable to reach authentication service.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingMode(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmed = passcode.trim();
    if (requiresSetup) {
      if (trimmed.length < 6) {
        setError("Choose a passcode of at least 6 characters.");
        return;
      }
      if (trimmed !== confirmPasscode.trim()) {
        setError("Passcodes do not match.");
        return;
      }
    } else if (!trimmed) {
      setError("Enter your teacher passcode.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/teacher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: requiresSetup ? "setup" : "login",
          passcode: trimmed,
        }),
      });

      const data = (await response.json()) as {
        token?: string;
        error?: string;
        requiresSetup?: boolean;
      };

      if (!response.ok || !data.token) {
        if (data.requiresSetup) {
          setRequiresSetup(true);
        }
        setError(data.error || "Sign-in failed.");
        return;
      }

      setPasscode("");
      setConfirmPasscode("");
      toast.success(
        requiresSetup
          ? "Teacher passcode saved. Quiz Studio unlocked."
          : "Signed in to Teacher Studio."
      );
      onSuccess(data.token);
    } catch {
      setError("Network error while verifying passcode.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogContent className="sm:max-w-md p-6 sm:p-7 gap-6 rounded-2xl bg-card border border-border">
      <DialogHeader className="space-y-1.5">
        <DialogTitle className="font-serif text-2xl font-semibold text-foreground">
          {requiresSetup ? "Set Teacher Passcode" : "Teacher Sign In"}
        </DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
          {requiresSetup
            ? "Create a passcode to unlock the Quiz Creation Studio for this session."
            : "Enter your teacher passcode to author and manage quizzes."}
        </DialogDescription>
      </DialogHeader>

      {checkingMode ? (
        <div className="py-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          <span>Checking studio access...</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="teacher-passcode">
              {requiresSetup ? "New passcode" : "Passcode"}
            </Label>
            <Input
              id="teacher-passcode"
              type="password"
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value);
                if (error) setError("");
              }}
              placeholder={
                requiresSetup ? "At least 6 characters" : "Enter passcode"
              }
              autoFocus
              autoComplete={requiresSetup ? "new-password" : "current-password"}
              className="h-10"
            />
          </div>

          {requiresSetup && (
            <div className="space-y-2">
              <Label htmlFor="teacher-passcode-confirm">Confirm passcode</Label>
              <Input
                id="teacher-passcode-confirm"
                type="password"
                value={confirmPasscode}
                onChange={(e) => {
                  setConfirmPasscode(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Re-enter passcode"
                autoComplete="new-password"
                className="h-10"
              />
              <p className="text-xs text-muted-foreground pt-1">
                For permanent deployments, configure{" "}
                <code className="font-mono text-foreground">
                  TEACHER_PASSCODE
                </code>{" "}
                in your environment secrets.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 text-sm text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg px-3.5 py-2.5"
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-700 dark:text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              <span>{requiresSetup ? "Save & Open Studio" : "Sign In"}</span>
            </Button>
          </div>
        </form>
      )}
    </DialogContent>
  );
}

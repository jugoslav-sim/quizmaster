"use client";

import React, { useState } from "react";
import { BookOpen } from "lucide-react";

interface EditorialImageProps {
  src: string;
  alt: string;
  fallbackLabel: string;
  className?: string;
  imgClassName?: string;
}

export function EditorialImage({
  src,
  alt,
  fallbackLabel,
  className = "",
  imgClassName = "",
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-secondary text-muted-foreground ${className}`}
      >
        <BookOpen className="w-6 h-6 opacity-60" />
        <span className="text-xs font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-secondary ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-[filter,transform] duration-300 dark:brightness-[0.84] dark:contrast-[1.04] ${imgClassName}`}
      />
    </div>
  );
}

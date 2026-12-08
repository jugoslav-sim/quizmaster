import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gemini QuizMaster",
  description:
    "AI-powered educational testing platform for teachers and students. Generate quizzes from multimodal sources, take timed tests with semantic AI grading, and export branded PDF reports.",
  openGraph: {
    title: "Gemini QuizMaster",
    description:
      "AI-powered educational testing platform for teachers and students. Generate quizzes from multimodal sources, take timed tests with semantic AI grading, and export branded PDF reports.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Gemini QuizMaster",
    description:
      "AI-powered educational testing platform for teachers and students. Generate quizzes from multimodal sources, take timed tests with semantic AI grading, and export branded PDF reports.",
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('quizmaster_theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        fraunces.variable,
        plusJakartaSans.variable,
        ibmPlexMono.variable,
        "font-sans"
      )}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning className="font-sans">
        <TooltipProvider delay={200}>
          {children}
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </body>
    </html>
  );
}

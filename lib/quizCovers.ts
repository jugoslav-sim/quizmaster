"use client";

import heroEditorialStudy from "@/src/assets/images/hero_editorial_study_1796739552371.jpg";
import coverTechSystems from "@/src/assets/images/cover_tech_systems_1796739554037.jpg";
import coverSpacePhysics from "@/src/assets/images/cover_space_physics_1796739554249.jpg";
import coverLifeChemistry from "@/src/assets/images/cover_life_chemistry_1796739554229.jpg";
import coverHumanitiesArt from "@/src/assets/images/cover_humanities_art_1796739555123.jpg";
import coverGeneralStudy from "@/src/assets/images/cover_general_study_1796739554948.jpg";
import { StoredQuiz } from "@/types/quiz";

export interface EditorialCover {
  src: string;
  alt: string;
  category: string;
}

export const HERO_ILLUSTRATION: EditorialCover = {
  src: heroEditorialStudy.src,
  alt: "Minimalist ink illustration of an open study notebook with geometric line diagrams, an olive sprig, and a drafting compass on warm cotton paper",
  category: "Editorial Study",
};

const COVER_CATALOG: Record<
  "tech" | "space" | "life" | "humanities" | "general",
  EditorialCover
> = {
  tech: {
    src: coverTechSystems.src,
    alt: "Minimalist isometric ink illustration of layered architectural planes and connected system nodes",
    category: "Computing & Systems",
  },
  space: {
    src: coverSpacePhysics.src,
    alt: "Minimalist ink illustration of concentric planetary orbits, crescent moon, and astrolabe arcs",
    category: "Space & Physics",
  },
  life: {
    src: coverLifeChemistry.src,
    alt: "Minimalist botanical ink drawing of a leaf layered with hexagonal molecular geometry",
    category: "Biology & Chemistry",
  },
  humanities: {
    src: coverHumanitiesArt.src,
    alt: "Minimalist ink illustration of classical arches, meridian globe lines, and an open archival volume",
    category: "Humanities & Economics",
  },
  general: {
    src: coverGeneralStudy.src,
    alt: "Minimalist ink illustration of open study volumes, a geometric set-square, and a fountain pen nib",
    category: "General Curriculum",
  },
};

const SUBJECT_RULES: Array<{
  key: keyof typeof COVER_CATALOG;
  keywords: RegExp;
}> = [
  {
    key: "tech",
    keywords:
      /\b(web|http|css|html|javascript|typescript|python|java|rust|software|code|coding|programming|algorithm|data structure|database|sql|network|cloud|server|api|react|next\.js|full-stack|computing|computer|cyber|ai|machine learning|neural|engineering|hardware|cpu)\b/i,
  },
  {
    key: "space",
    keywords:
      /\b(planet|astronomy|cosmic|solar|space|astrophysics|orbit|galaxy|star|moon|black hole|physics|quantum|gravity|relativity|thermodynamics|mechanics|optics|calculus|algebra|geometry|math|mathematics|statistics|probability)\b/i,
  },
  {
    key: "life",
    keywords:
      /\b(biology|chemistry|organic|cell|cellular|photosynthesis|dna|rna|genetics|neuroscience|anatomy|physiology|medicine|medical|health|botany|plant|ecology|evolution|molecule|molecular|atom|biochemistry|enzyme|krebs|atp|acid)\b/i,
  },
  {
    key: "humanities",
    keywords:
      /\b(history|historical|war|civilization|economics|microeconomics|macroeconomics|finance|market|supply|literature|poetry|novel|philosophy|ethics|law|legal|politics|government|sociology|psychology|geography|art|architecture|music|language|linguistics)\b/i,
  },
];

export function getQuizCover(quiz: StoredQuiz): EditorialCover {
  const haystack = `${quiz.config.topic} ${quiz.data.title} ${quiz.data.description}`;
  for (const rule of SUBJECT_RULES) {
    if (rule.keywords.test(haystack)) {
      return COVER_CATALOG[rule.key];
    }
  }
  return COVER_CATALOG.general;
}

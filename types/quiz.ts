export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer' | 'fill_in_the_blank';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface QuizConfig {
  topic: string;
  questionCount: number; // 1-50, default 10
  difficulty: Difficulty;
  questionTypes: QuestionType[];
  language: string; // e.g. 'English', 'Spanish', 'French', etc.
  sourceText?: string;
  sourceUrl?: string;
  fileData?: {
    mimeType: string;
    data: string; // base64
    fileName?: string;
  };
  timeLimit?: number; // minutes; 0 or undefined = untimed
}

export interface Question {
  id: number;
  type: QuestionType;
  question: string;
  options?: string[]; // 4 options for MC, 2 for TF, undefined for short answer
  correctAnswer: string;
  explanation: string;
}

export interface QuizData {
  title: string;
  description: string;
  questions: Question[];
}

export interface UserAnswer {
  questionId: number;
  answer: string;
}

export interface GradedQuestion extends Question {
  userAnswer: string;
  isCorrect: boolean;
  score: number; // 0 or 1
  feedback?: string; // AI reasoning for subjective answers
}

export interface QuizResult {
  quizId?: string;
  quizTitle: string;
  studentName: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  timeSpentSeconds?: number;
  gradedQuestions: GradedQuestion[];
  generatedAt: string;
}

export interface StoredQuiz {
  id: string;
  createdAt: number;
  config: QuizConfig;
  data: QuizData;
}

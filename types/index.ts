export type Subject = "graphics" | "lighting";
export type QuestionType = "multiple-choice" | "identification";
export type Difficulty = "easy" | "medium" | "hard";

export interface Question {
  id: string;
  conceptId: string;
  subject: Subject;
  topic: string;
  type: QuestionType;
  prompt: string;
  choices: string[];
  answer: string;
  accepted: string[];
  explanation: string;
  difficulty: Difficulty;
  sourcePdf: string;
  page: number;
}

export interface Attempt {
  questionId: string;
  correct: boolean;
  timestamp: number;
}

export interface QuizRecord {
  id: string;
  date: number;
  subject: Subject | "all";
  score: number;
  total: number;
  duration: number;
}

export interface ProgressState {
  attempts: Attempt[];
  bookmarks: string[];
  quizRecords: QuizRecord[];
  xp: number;
  bestStreak: number;
  dailyGoal: number;
  dailyCounts: Record<string, number>;
  completedConcepts: string[];
}

export const initialProgress: ProgressState = {
  attempts: [], bookmarks: [], quizRecords: [], xp: 0, bestStreak: 0,
  dailyGoal: 10, dailyCounts: {}, completedConcepts: [],
};

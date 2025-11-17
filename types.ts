import type { ElementType } from 'react';

export interface ChatMessage {
    sender: 'user' | 'genius';
    text: string;
    isError?: boolean;
}

export interface PlanActivity {
  id: string;
  text: string;
  completed: boolean;
}

export interface PlanDay {
  day: string;
  activities: PlanActivity[];
}

export interface GradeItem {
  name: string;
  grade: number;
}

export interface GradeCategory {
  name: string;
  weight: number;
  items: GradeItem[];
}

export interface Subject {
  name: string;
  trend: 'up' | 'down' | 'stable';
  forecast: string;
  categories: GradeCategory[];
}

export interface Flashcard {
  question: string;
  answer: string;
}

// FIX: Add missing Document type definition
export interface Document {
  id: number;
  created_at: string;
  file_name: string;
  storage_path: string;
}

export interface DocumentContext {
  name: string;
  content: string;
}

// --- New types for guided learning sessions ---

export interface TestQuestion {
  question: string;
}

export interface Chapter {
  title: string;
  content: string; // Markdown formatted content
  testQuestions: TestQuestion[];
}

export interface LearningModule {
  topic: string;
  introduction: string;
  chapters: Chapter[];
  summary: string;
}

// --- New types for Gamification ---

export type GamificationEvent =
  | 'task_completed'
  | 'work_session_completed'
  | 'flashcards_generated'
  | 'guided_session_completed';

export interface AchievementDefinition {
    id: string;
    name: string;
    description: string;
    condition: (state: GamificationState) => boolean;
    xp: number;
}

export interface AchievementStatus {
    id: string;
    unlocked: boolean;
    unlockedAt?: number;
}

export interface GamificationState {
    xp: number;
    level: number;
    currentStreak: number;
    lastActivityDate: number | null;
    achievements: AchievementStatus[];
    stats: {
        tasksCompleted: number;
        workSessionsCompleted: number;
        flashcardsGenerated: number;
        guidedSessionsCompleted: number;
    };
}

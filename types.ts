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

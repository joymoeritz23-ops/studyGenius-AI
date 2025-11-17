import type { ElementType } from 'react';

export interface ChatMessage {
    sender: 'user' | 'genius';
    text: string;
    isError?: boolean;
}

export interface Todo {
  id: number;
  text: string;
  completed: boolean;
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

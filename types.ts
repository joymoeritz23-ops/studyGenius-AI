import type { ElementType } from 'react';

export interface Task {
  time: string;
  title: string;
  // FIX: Use ElementType directly after importing it.
  icon: ElementType;
}

export interface Stat {
  label: string;
  value: string;
  // FIX: Use ElementType directly after importing it.
  icon: ElementType;
}

export interface ChatMessage {
    sender: 'user' | 'genius';
    text: string;
    isError?: boolean;
}
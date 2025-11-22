
import type { ElementType } from 'react';

export interface ChatMessage {
    sender: 'user' | 'genius';
    text: string;
    isError?: boolean;
    contextUsed?: {
        documentName: string;
    };
    followUpSuggestions?: FollowUpSuggestion[];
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

// --- New type for Feynman Flashcards ---
export interface FeynmanFlashcard {
    complexDefinition: string;
    feynmanSimplification: string;
    realWorldAnalogy: string;
    visualMemoryHook: string;
    testQuestion: string;
}

export interface FlashcardWithId extends Flashcard {
  id: number;
  feynman_data?: FeynmanFlashcard | null; // Optional to support both types
}

export interface FlashcardDeck {
  id: number;
  created_at: string;
  deck_name: string;
  flashcards: FlashcardWithId[];
}


export interface Document {
  id: number;
  created_at: string;
  file_name: string;
  storage_path: string;
}

export interface DocumentContext {
  name: string;
  mimeType: string;
  content: string; // Text content for text files, or a description for binary files
  base64Data?: string; // Base64 encoded data for images
}

// --- New types for Learning Adventure ---

export interface QuestQuestion {
    questionText: string;
    type: 'multiple-choice' | 'open-ended';
    options?: string[];
    correctAnswer: string;
}

export interface QuestChapter {
    title: string;
    intro: string;
    questions: QuestQuestion[];
}

export interface LearningQuest {
    topic: string;
    introduction: string;
    chapters: QuestChapter[];
    summary: string;
}


// --- New types for Gamification ---

export type GamificationEvent =
  | 'task_completed'
  | 'work_session_completed'
  | 'flashcards_generated'
  | 'guided_session_completed'
  | 'test_simulation_completed'
  | 'easy_question_correct'
  | 'medium_question_correct'
  | 'boss_question_correct'
  | 'question_incorrect'
  | 'quest_completed'
  | 'knowledge_saved'; // New event


export type HealthTrigger = 'TIMER_BREAK' | 'GENERAL_WELLBEING';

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
        testSimulationsCompleted: number;
        questsCompleted: number;
        knowledgeBlocksSaved: number; // New stat
    };
    comboCounter: number;
    lastCorrectAnswerTimestamp: number | null;
}

export interface UserProfile {
  id?: number;
  created_at?: string;
  name: string;
  grade: string;
  subjects: string;
  goals: string;
  worries: string;
  bedtime: string;
  wake_up_time: string;
  country: string;
}

// --- New types for Inspiration Hub ---
export interface InspirationPrompt {
    id: string;
    subject: string;
    prompt: string;
    ageRange: string;
    skills: string[];
}

// --- Types for Mock Exams & Test Performance Optimizer ---
export interface MockExamQuestion {
    id: string;
    question: string;
    type: 'multiple-choice' | 'open-ended';
    options?: string[]; // For multiple-choice
}

export interface UserAnswer {
    questionId: string;
    answer: string;
}

export interface DetailedQuestionFeedback {
    questionId: string;
    question: string;
    userAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    errorType: 'Wissenslücke' | 'Unvollständige Antwort' | 'Transfer-Fehler' | 'Flüchtigkeitsfehler' | 'Strategie-Fehler' | 'Kein Fehler';
    analysis: string; // e.g., "Du kennst die Info, vergisst aber Details unter Druck"
    recommendedAction: string; // e.g., "Trainiere, Anforderungen genauer zu lesen"
}

export interface ErrorPattern {
    errorType: string;
    percentage: number;
    tendency: string; // e.g., "Besonders bei zeitgesteuerten Tests"
}

export interface ExamEvaluation {
    overallScore: number;
    totalQuestions: number;
    overallFeedback: string;
    strengths: string[];
    areasForImprovement: string[];
    detailedFeedbackPerQuestion: DetailedQuestionFeedback[];
    errorPatternAnalysis: ErrorPattern[];
}


export interface MockExamResult {
  id?: number;
  created_at?: string;
  topic: string;
  score: number;
  total_questions: number;
  evaluation: ExamEvaluation;
}

export type TestPerformanceLevel = 'TRAININGS-TEST' | 'ASSISTED-TEST' | 'ECHT-TEST' | 'ÜBERRASCHUNGS-TEST';

export interface LevelConfig {
    title: string;
    description: string;
    allowNotes: boolean;
    timeLimit: number | null; // in seconds, null for unlimited
    showHints: boolean;
    stressLevel: 'low' | 'medium' | 'high' | 'very-high';
}


// --- New types for "Deepthink & Cyberboost" interactive feedback ---
export interface FollowUpSuggestion {
    prompt: string;
    icon: 'simplify' | 'example' | 'relation' | 'pitfall';
}

// --- New types for Mnemonics ---
export interface Mnemonic {
    term: string;
    mnemonic: string;
    explanation: string;
    type: 'rhyme' | 'acronym' | 'visual' | 'story';
}

// --- New types for Knowledge Base ---
export interface KnowledgeBlock {
    id: number;
    created_at: string;
    topic: string; // This will serve as the "Title"
    subject?: string; // e.g., "Chemie"
    topic_area?: string; // e.g., "Anorganische Chemie"
    content: string;
    source_document?: string;
    tags?: string[];
}

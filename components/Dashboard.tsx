import React, { useState, useEffect, useCallback } from 'react';
import GeniusCoach from './GeniusCoach';
import StudyPlanner from './StudyPlanner';
import Timer from './Timer';
import GradeTracker from './GradeTracker';
import SmartFlashcards from './SmartFlashcards';
import DocumentLibrary from './DocumentLibrary';
import Stats from './Stats';
import PersonaTester from './PersonaTester';
import Gamification from './Gamification';
import HealthAdvisor from './HealthAdvisor';
import ProfileSetup from './ProfileSetup';
import QuickActions from './QuickActions';
import InspirationHub from './InspirationHub';
import TestPerformanceOptimizer from './TestPerformanceOptimizer';
import Schedule from './Schedule';
import LearningAdventure from './LearningAdventure'; // Import the new Adventure component
import { getProfile } from '../services/profileService';
import type { DocumentContext, HealthTrigger, UserProfile } from '../types';
import { generateHealthTip } from '../services/geminiService';
import { useGamification } from '../hooks/useGamification';

interface ScheduleItem {
  id: string;
  time: string;
  description: string;
  completed: boolean;
}


const Dashboard: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const { gamificationState } = useGamification();
  
  const [activeLearningTopic, setActiveLearningTopic] = useState<string | null>(null);
  const [activeDocument, setActiveDocument] = useState<DocumentContext | null>(null);

  // --- State for Health Advisor ---
  const [healthTip, setHealthTip] = useState<string>('');
  const [isTipLoading, setIsTipLoading] = useState<boolean>(true);
  const [workSessionCounter, setWorkSessionCounter] = useState<number>(0);

  // --- State for Inspiration Hub actions ---
  const [actionablePrompt, setActionablePrompt] = useState<string | null>(null);
  
  // --- State for cross-module feedback loops ---
  const [planRequest, setPlanRequest] = useState<string | null>(null);
  const [flashcardRequest, setFlashcardRequest] = useState<string | null>(null);
  const [flashcardTopic, setFlashcardTopic] = useState<string | null>(null);

  // --- State for Test Performance Optimizer ---
  const [isTestOptimizerActive, setIsTestOptimizerActive] = useState(false);
  const [testOptimizerTopic, setTestOptimizerTopic] = useState<string | null>(null);

  // --- State for Learning Adventure ---
  const [isAdventureActive, setIsAdventureActive] = useState(false);
  const [adventureTopic, setAdventureTopic] = useState<string | null>(null);
  
  // --- State for the new interactive schedule ---
  const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>([
      { id: '1', time: '10:00', description: 'Mathe Klausur', completed: false },
      { id: '2', time: '14:00', description: 'Bio Hausaufgaben', completed: false },
  ]);

  const addScheduleItem = (item: Omit<ScheduleItem, 'id' | 'completed'>) => {
    const newItem: ScheduleItem = { ...item, id: crypto.randomUUID(), completed: false };
    setScheduleItems(prev => [...prev, newItem].sort((a, b) => a.time.localeCompare(b.time)));
  };

  const removeScheduleItem = (id: string) => {
    setScheduleItems(prev => prev.filter(item => item.id !== id));
  };

  const toggleScheduleItem = (id: string) => {
    setScheduleItems(prev => prev.map(item => item.id === id ? { ...item, completed: !item.completed } : item));
  };


  useEffect(() => {
    const checkProfile = async () => {
      setProfileError(null);
      try {
        const existingProfile = await getProfile();
        setProfile(existingProfile);
      } catch (error) {
        console.error("Could not check for profile:", error);
        // This might happen if Supabase is not configured yet. The UI will guide the user.
        setProfileError(`Fehler beim Laden des Profils: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}. Bitte lade die Seite neu.`);
      } finally {
        // FIX: Corrected state setter from setIsLoading to setIsLoadingProfile
        setIsLoadingProfile(false);
      }
    };
    checkProfile();
  }, []);

  const fetchHealthTip = useCallback(async (trigger: HealthTrigger) => {
    if (!profile) return;
    setIsTipLoading(true);
    try {
      const tip = await generateHealthTip(trigger, profile, activeDocument);
      setHealthTip(tip);
    } catch (error) {
      console.error("Failed to fetch health tip:", error);
      setHealthTip("Tipp konnte nicht geladen werden. Versuche es später erneut.");
    } finally {
      setIsTipLoading(false);
    }
  }, [activeDocument, profile]);

  // Fetch initial tip on component mount, only if profile exists
  useEffect(() => {
    if (profile) {
      fetchHealthTip('GENERAL_WELLBEING');
    }
  }, [profile, fetchHealthTip]);

  const handleWorkSessionCompleted = () => {
    const newCount = workSessionCounter + 1;
    setWorkSessionCounter(newCount);
    // Trigger a break tip after every 2 work sessions
    if (newCount > 0 && newCount % 2 === 0) {
      fetchHealthTip('TIMER_BREAK');
    }
  };

  const handleStartLearning = (topic: string) => {
    setActiveLearningTopic(topic);
  };

  const handleEndLearning = () => {
    setActiveLearningTopic(null);
  }

  const handleSetDocumentContext = (doc: DocumentContext | null) => {
    setActiveDocument(doc);
  };
  
  const handleProfileSaved = (savedProfile: UserProfile) => {
    setProfile(savedProfile);
    setProfileError(null);
  };
  
  const handleInspirationPromptAction = (prompt: string) => {
    setActionablePrompt(prompt);
    document.getElementById('genius-coach-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInspirationFlashcardAction = (topic: string) => {
    setFlashcardTopic(topic);
    document.getElementById('flashcards-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleStartTestPrep = (topic: string) => {
    if (topic && topic.trim()) {
        setTestOptimizerTopic(topic.trim());
        setIsTestOptimizerActive(true);
    }
  };
  
  const handleStartAdventure = (topic: string) => {
    if (topic && topic.trim()) {
        setAdventureTopic(topic.trim());
        setIsAdventureActive(true);
    }
  };

  const handleAdventureFinish = (options?: { createFlashcards?: boolean }) => {
    if (options?.createFlashcards && adventureTopic) {
        handleInspirationFlashcardAction(adventureTopic);
    }
    setIsAdventureActive(false);
    setAdventureTopic(null);
  };

  const handleTestPrepFinish = () => {
    setIsTestOptimizerActive(false);
    setTestOptimizerTopic(null);
  };
  
  const handleGeneratePlanFromExam = (topics: string[]) => {
      const goal = `Meine Schwächen aus der letzten Klausur verbessern: ${topics.join(', ')}`;
      setPlanRequest(goal);
      handleTestPrepFinish();
      setTimeout(() => document.getElementById('study-planner-section')?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const handleGenerateFlashcardsFromExam = (topics: string[]) => {
      const topic = `Meine Schwächen: ${topics.join(', ')}`;
      setFlashcardRequest(topic);
      handleTestPrepFinish();
      setTimeout(() => document.getElementById('flashcards-section')?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  if (isLoadingProfile) {
    return (
      <div className="flex justify-center items-center min-h-screen text-brand-text-secondary">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-brand-primary border-t-brand-accent rounded-full animate-spin"></div>
          <p>Lade dein Lern-Universum...</p>
        </div>
      </div>
    );
  }
  
  if (profileError) {
    return (
      <div className="flex justify-center items-center min-h-screen text-brand-text-secondary">
        <div className="bg-brand-surface p-8 rounded-lg shadow-lg text-center max-w-md">
            <h2 className="text-xl font-bold text-red-400 mb-4">Verbindungsfehler</h2>
            <p className="mb-6">{profileError}</p>
            <button
                onClick={() => window.location.reload()}
                className="bg-brand-accent text-white font-bold py-2 px-6 rounded-lg hover:bg-brand-accent-hover transition-colors"
            >
                Seite neu laden
            </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <ProfileSetup onProfileSaved={handleProfileSaved} />;
  }

  return (
    <>
      {isTestOptimizerActive && testOptimizerTopic && profile && (
        <TestPerformanceOptimizer
          topic={testOptimizerTopic}
          profile={profile}
          onFinish={handleTestPrepFinish}
          onGeneratePlanFromResults={handleGeneratePlanFromExam}
          onGenerateFlashcardsFromResults={handleGenerateFlashcardsFromExam}
        />
      )}
      {isAdventureActive && adventureTopic && profile && (
        <LearningAdventure
          topic={adventureTopic}
          profile={profile}
          onFinish={handleAdventureFinish}
        />
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content: AI Coach */}
        <div className="lg:col-span-2" id="genius-coach-section">
          <GeniusCoach 
            profile={profile}
            activeTopic={activeLearningTopic} 
            onSessionEnd={handleEndLearning}
            activeDocument={activeDocument}
            onSetDocumentContext={handleSetDocumentContext}
            actionablePrompt={actionablePrompt}
            onActionablePromptHandled={() => setActionablePrompt(null)}
            onStartExam={handleStartTestPrep}
          />
        </div>

        {/* Sidebar Content */}
        <div className="flex flex-col gap-6">
          <Stats profile={profile} gamificationState={gamificationState} />
          <Schedule 
            items={scheduleItems}
            onAddItem={addScheduleItem}
            onRemoveItem={removeScheduleItem}
            onToggleItem={toggleScheduleItem}
          />
          <QuickActions onStartTestPrep={handleStartTestPrep} onStartAdventure={handleStartAdventure} />
          <Gamification />
          <HealthAdvisor
            profile={profile}
            tip={healthTip}
            isLoading={isTipLoading}
            onNewTipRequest={() => fetchHealthTip('GENERAL_WELLBEING')}
          />
          <InspirationHub 
            onPromptAction={handleInspirationPromptAction} 
            onFlashcardAction={handleInspirationFlashcardAction}
            onStartExam={handleStartTestPrep}
          />
          <div id="study-planner-section">
            <StudyPlanner 
              profile={profile} 
              onStartTopic={handleStartLearning}
              onStartExam={handleStartTestPrep}
              planRequest={planRequest}
              onPlanRequestHandled={() => setPlanRequest(null)}
            />
          </div>
          <div id="timer-section">
            <Timer onWorkSessionComplete={handleWorkSessionCompleted} />
          </div>
          <div id="flashcards-section">
            <SmartFlashcards 
              profile={profile} 
              initialTopic={flashcardTopic}
              onInitialTopicHandled={() => setFlashcardTopic(null)}
              flashcardRequest={flashcardRequest}
              onFlashcardRequestHandled={() => setFlashcardRequest(null)}
            />
          </div>
          <DocumentLibrary 
            onSetDocumentContext={handleSetDocumentContext}
            activeDocumentName={activeDocument?.name || null}
          />
          <GradeTracker />
          <PersonaTester profile={profile}/>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
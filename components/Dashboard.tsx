import React, { useState } from 'react';
import GeniusCoach from './GeniusCoach';
import StudyPlanner from './StudyPlanner';
import Timer from './Timer';
import GradeTracker from './GradeTracker';
import SmartFlashcards from './SmartFlashcards';
import DocumentLibrary from './DocumentLibrary';
import Stats from './Stats';
import PersonaTester from './PersonaTester';
import Gamification from './Gamification'; // Import the new component
import type { DocumentContext } from '../types';

const Dashboard: React.FC = () => {
  const [activeLearningTopic, setActiveLearningTopic] = useState<string | null>(null);
  const [activeDocument, setActiveDocument] = useState<DocumentContext | null>(null);

  const handleStartLearning = (topic: string) => {
    setActiveLearningTopic(topic);
  };

  const handleEndLearning = () => {
    setActiveLearningTopic(null);
  }

  const handleSetDocumentContext = (doc: DocumentContext | null) => {
    setActiveDocument(doc);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content: AI Coach */}
      <div className="lg:col-span-2">
        <GeniusCoach 
          activeTopic={activeLearningTopic} 
          onSessionEnd={handleEndLearning}
          activeDocument={activeDocument}
          onSetDocumentContext={handleSetDocumentContext}
        />
      </div>

      {/* Sidebar Content */}
      <div className="flex flex-col gap-6">
        <Gamification /> {/* Add the new component here */}
        <PersonaTester />
        <Stats />
        <DocumentLibrary 
          onSetDocumentContext={handleSetDocumentContext}
          activeDocumentName={activeDocument?.name || null}
        />
        <SmartFlashcards />
        <StudyPlanner onStartTopic={handleStartLearning} />
        <GradeTracker />
        <Timer />
      </div>
    </div>
  );
};

export default Dashboard;

import React, { useState } from 'react';
import GeniusCoach from './GeniusCoach';
import StudyPlanner from './StudyPlanner';
import Timer from './Timer';
import GradeTracker from './GradeTracker';
import SmartFlashcards from './SmartFlashcards';

const Dashboard: React.FC = () => {
  const [activeLearningTopic, setActiveLearningTopic] = useState<string | null>(null);

  const handleStartLearning = (topic: string) => {
    setActiveLearningTopic(topic);
  };

  const handleEndLearning = () => {
    setActiveLearningTopic(null);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content: AI Coach */}
      <div className="lg:col-span-2">
        <GeniusCoach activeTopic={activeLearningTopic} onSessionEnd={handleEndLearning} />
      </div>

      {/* Sidebar Content */}
      <div className="flex flex-col gap-6">
        <SmartFlashcards />
        <StudyPlanner onStartTopic={handleStartLearning} />
        <GradeTracker />
        <Timer />
      </div>
    </div>
  );
};

export default Dashboard;

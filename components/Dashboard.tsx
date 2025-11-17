import React from 'react';
import GeniusCoach from './GeniusCoach';
import TodoList from './TodoList';
import Timer from './Timer';
import GradeTracker from './GradeTracker';
import SmartFlashcards from './SmartFlashcards';

const Dashboard: React.FC = () => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content: AI Coach */}
      <div className="lg:col-span-2">
        <GeniusCoach />
      </div>

      {/* Sidebar Content */}
      <div className="flex flex-col gap-6">
        <SmartFlashcards />
        <TodoList />
        <GradeTracker />
        <Timer />
      </div>
    </div>
  );
};

export default Dashboard;
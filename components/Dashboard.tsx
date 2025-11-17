
import React from 'react';
import GeniusCoach from './GeniusCoach';
import Schedule from './Schedule';
import QuickActions from './QuickActions';
import Stats from './Stats';
import { SparklesIcon } from './icons';

const Dashboard: React.FC = () => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content: AI Coach */}
      <div className="lg:col-span-2">
        <GeniusCoach />
      </div>

      {/* Sidebar Content */}
      <div className="flex flex-col gap-6">
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
           <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-brand-text">StudyGenius AI</h2>
              <SparklesIcon className="w-6 h-6 text-brand-accent"/>
           </div>
           <p className="text-brand-text-secondary">"Guten Morgen Alex! Heute steht deine Mathe-Klausur in 3 Tagen an. Lass uns die Integralrechnung nochmal durchgehen!"</p>
        </div>
        <Schedule />
        <Stats />
        <QuickActions />
      </div>
    </div>
  );
};

export default Dashboard;

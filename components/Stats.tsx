import React from 'react';
import { FireIcon } from './icons';
import type { UserProfile, GamificationState } from '../types';

interface StatsProps {
    profile: UserProfile;
    gamificationState: GamificationState;
}

// Mock data, can be replaced with real data from other modules
const MOCK_DATA = {
    studyTime: "2h 15min",
    tasksDone: 8,
    tasksTotal: 12,
    focusScore: 87,
};

const Stats: React.FC<StatsProps> = ({ profile, gamificationState }) => {

    const { currentStreak } = gamificationState;

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg animate-fade-in">
            <div className="text-center mb-6">
                <div className="inline-block bg-brand-primary p-4 rounded-full mb-2">
                    <div className="w-16 h-16 rounded-full bg-brand-accent flex items-center justify-center text-brand-bg text-3xl font-bold">
                        G
                    </div>
                </div>
                <h2 className="text-2xl font-bold text-brand-text">Bereit für Mathe?</h2>
                <p className="text-brand-text-secondary">Let's go! 💪</p>
            </div>
            
            <div className="mb-6">
                <h3 className="text-sm font-bold uppercase text-brand-text-secondary mb-2">HEUTE</h3>
                <div className="space-y-2">
                    <div className="flex items-center bg-brand-primary p-3 rounded-lg">
                        <ClockIcon className="w-5 h-5 text-brand-accent mr-3" />
                        <span className="text-brand-text text-sm font-medium">10:00 - Mathe Klausur</span>
                        <div className="ml-auto w-6 h-6 rounded-full border-2 border-brand-accent flex items-center justify-center">
                            <FireIcon className="w-4 h-4 text-brand-accent" />
                        </div>
                    </div>
                     <div className="flex items-center bg-brand-primary p-3 rounded-lg">
                        <BookOpenIcon className="w-5 h-5 text-brand-accent mr-3" />
                        <span className="text-brand-text text-sm font-medium">14:00 - Bio Hausaufgaben</span>
                        <div className="ml-auto w-6 h-6 rounded-full border-2 border-brand-secondary flex items-center justify-center" />
                    </div>
                </div>
            </div>

            <div>
                <h3 className="text-sm font-bold uppercase text-brand-text-secondary mb-2">STATS</h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="bg-brand-primary p-3 rounded-lg">
                        <p className="font-bold text-xl text-brand-text">{currentStreak}</p>
                        <p className="text-xs text-brand-text-secondary">Streak</p>
                    </div>
                     <div className="bg-brand-primary p-3 rounded-lg">
                        <p className="font-bold text-xl text-brand-text">{MOCK_DATA.studyTime}</p>
                        <p className="text-xs text-brand-text-secondary">Study Time</p>
                    </div>
                     <div className="bg-brand-primary p-3 rounded-lg">
                        <p className="font-bold text-xl text-brand-text">{MOCK_DATA.tasksDone}/{MOCK_DATA.tasksTotal}</p>
                        <p className="text-xs text-brand-text-secondary">Tasks Done</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Add missing icons locally to avoid dependency issues
const ClockIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const BookOpenIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
  </svg>
);


export default Stats;
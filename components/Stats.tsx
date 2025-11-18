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

export default Stats;

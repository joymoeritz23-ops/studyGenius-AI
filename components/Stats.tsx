import React, { useState, useEffect } from 'react';
import { ChartBarIcon, SparklesIcon } from './icons';
import { generateLearningInsights } from '../services/geminiService';
import type { UserProfile } from '../types';

interface StatsProps {
    profile: UserProfile;
}

// Mock data, to be replaced with real data from other modules
const MOCK_STATS = {
    weeklyHours: [1.5, 2, 3.5, 1, 2.5, 4, 0.5], // Mon-Sun
    topicFocus: [
        { topic: 'Mathematik', percentage: 60, color: 'bg-teal-500' },
        { topic: 'Physik', percentage: 30, color: 'bg-sky-500' },
        { topic: 'Andere', percentage: 10, color: 'bg-gray-500' },
    ],
};

const WEEK_DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

const Stats: React.FC<StatsProps> = ({ profile }) => {
    const [insight, setInsight] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);
    
    useEffect(() => {
        const fetchInsight = async () => {
            setIsLoading(true);
            try {
                const generatedInsight = await generateLearningInsights(MOCK_STATS, profile);
                setInsight(generatedInsight);
            } catch (error) {
                console.error("Failed to generate learning insights:", error);
                setInsight("Einblicke konnten nicht geladen werden.");
            } finally {
                setIsLoading(false);
            }
        };
        fetchInsight();
    }, [profile]);
    
    const maxHours = Math.max(...MOCK_STATS.weeklyHours, 1);

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg animate-fade-in">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <ChartBarIcon className="w-6 h-6 text-brand-accent"/>
                Lern-Statistiken
            </h3>

            {/* Weekly Study Time Chart */}
            <div className="mb-6">
                <h4 className="text-sm font-semibold text-brand-text-secondary mb-2">Lernzeit diese Woche</h4>
                <div className="flex justify-between items-end h-32 gap-2 p-2 bg-brand-primary rounded-lg">
                    {MOCK_STATS.weeklyHours.map((hours, index) => (
                        <div key={index} className="flex-1 flex flex-col items-center justify-end gap-1 group">
                            <div className="relative w-full h-full flex items-end">
                                <div
                                    className="w-full bg-brand-secondary rounded-t-sm group-hover:bg-brand-accent transition-colors"
                                    style={{ height: `${(hours / maxHours) * 100}%` }}
                                ></div>
                                <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs text-brand-text-secondary opacity-0 group-hover:opacity-100 transition-opacity">
                                    {hours.toFixed(1)}h
                                </span>
                            </div>
                            <span className="text-xs text-brand-text-secondary">{WEEK_DAYS[index]}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Topic Focus */}
            <div className="mb-6">
                 <h4 className="text-sm font-semibold text-brand-text-secondary mb-2">Themen-Fokus</h4>
                 <div className="flex w-full h-4 rounded-full overflow-hidden bg-brand-primary">
                     {MOCK_STATS.topicFocus.map((topic) => (
                         <div
                            key={topic.topic}
                            className={`${topic.color} transition-all duration-300`}
                            style={{ width: `${topic.percentage}%` }}
                            title={`${topic.topic}: ${topic.percentage}%`}
                         ></div>
                     ))}
                 </div>
                 <div className="flex justify-start gap-4 mt-2 text-xs">
                    {MOCK_STATS.topicFocus.map((topic) => (
                        <div key={topic.topic} className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${topic.color}`}></span>
                            <span className="text-brand-text-secondary">{topic.topic}</span>
                        </div>
                     ))}
                 </div>
            </div>

            {/* AI Insight */}
            <div>
                 <h4 className="text-sm font-semibold text-brand-text-secondary mb-2">Einblick von GENIUS</h4>
                 <div className="bg-brand-primary/50 border-l-4 border-brand-accent rounded-r-lg p-3 min-h-[60px]">
                    <div className="flex gap-3">
                        <SparklesIcon className="w-5 h-5 text-brand-accent flex-shrink-0 mt-0.5" />
                        {isLoading ? (
                             <div className="w-full space-y-2">
                                <div className="h-3 bg-brand-secondary/50 rounded w-5/6 animate-pulse"></div>
                                <div className="h-3 bg-brand-secondary/50 rounded w-4/6 animate-pulse"></div>
                             </div>
                        ) : (
                             <p className="text-sm text-brand-text">{insight}</p>
                        )}
                    </div>
                 </div>
            </div>
        </div>
    );
};

export default Stats;

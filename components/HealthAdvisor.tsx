import React from 'react';
import { HeartIcon, RefreshIcon } from './icons';
import type { UserProfile } from '../types';

interface HealthAdvisorProps {
    profile: UserProfile;
    tip: string;
    isLoading: boolean;
    onNewTipRequest: () => void;
}

const HealthAdvisor: React.FC<HealthAdvisorProps> = ({ profile, tip, isLoading, onNewTipRequest }) => {
    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg animate-fade-in">
            <h3 className="text-lg font-bold mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <HeartIcon className="w-6 h-6 text-pink-400"/>
                    Gesundheits-Ratgeber
                </div>
                <button 
                    onClick={onNewTipRequest} 
                    disabled={isLoading}
                    className="p-1 rounded-md hover:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed" 
                    title="Neuen Tipp anfordern"
                >
                    <RefreshIcon className={`w-5 h-5 text-brand-text-secondary ${isLoading ? 'animate-spin' : ''}`} />
                </button>
            </h3>

            <div className="bg-brand-primary/50 border-l-4 border-pink-400 rounded-r-lg p-3 min-h-[60px]">
                <div className="flex gap-3">
                    <HeartIcon className="w-5 h-5 text-pink-400 flex-shrink-0 mt-0.5" />
                    {isLoading ? (
                         <div className="w-full space-y-2">
                            <div className="h-3 bg-brand-secondary/50 rounded w-5/6 animate-pulse"></div>
                            <div className="h-3 bg-brand-secondary/50 rounded w-4/6 animate-pulse"></div>
                         </div>
                    ) : (
                         <p className="text-sm text-brand-text">{tip}</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default HealthAdvisor;

import React, { useState } from 'react';
import { useGamification } from '../hooks/useGamification';
import { TrophyIcon, FireIcon, ArrowTrendingUpIcon, ChevronDownIcon } from './icons';

const Gamification: React.FC = () => {
    const { gamificationState, definitions, xpForNextLevel } = useGamification();
    const [showAchievements, setShowAchievements] = useState(false);
    
    const { xp, level, currentStreak, achievements, comboCounter } = gamificationState;
    const { currentLevelXp, nextLevelXp } = xpForNextLevel;
    
    const xpIntoLevel = xp - currentLevelXp;
    const xpForThisLevel = nextLevelXp - currentLevelXp;
    const progressPercentage = xpForThisLevel > 0 ? (xpIntoLevel / xpForThisLevel) * 100 : 100;

    const unlockedAchievements = achievements.filter(a => a.unlocked).length;

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg animate-fade-in">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <TrophyIcon className="w-6 h-6 text-yellow-400"/>
                Fortschritt & Erfolge
            </h3>
            
            {/* Level and XP Bar */}
            <div className="mb-4">
                <div className="flex justify-between items-baseline mb-1">
                    <p className="font-bold text-brand-text">Level {level}</p>
                    <p className="text-xs text-brand-text-secondary">{xp} / {nextLevelXp} XP</p>
                </div>
                <div className="w-full bg-brand-primary rounded-full h-2.5">
                    <div className="bg-brand-accent h-2.5 rounded-full" style={{ width: `${progressPercentage}%`, transition: 'width 0.5s ease-in-out' }}></div>
                </div>
            </div>

            {/* Streak & Combo */}
            <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="flex items-center gap-2 bg-brand-primary p-2 rounded-lg">
                    <FireIcon className={`w-6 h-6 ${currentStreak > 0 ? 'text-orange-500' : 'text-brand-secondary'}`} />
                    <div>
                        <p className="font-semibold text-sm text-brand-text">{currentStreak}-Tage</p>
                        <p className="text-xs text-brand-text-secondary">Streak</p>
                    </div>
                </div>
                <div className={`flex items-center gap-2 bg-brand-primary p-2 rounded-lg transition-opacity ${comboCounter > 1 ? 'opacity-100' : 'opacity-50'}`}>
                    <FireIcon className={`w-6 h-6 ${comboCounter > 1 ? 'text-red-500' : 'text-brand-secondary'}`} />
                    <div>
                        <p className="font-semibold text-sm text-brand-text">x{comboCounter}</p>
                        <p className="text-xs text-brand-text-secondary">Combo</p>
                    </div>
                </div>
            </div>
            
            {/* Achievements Toggle */}
            <button onClick={() => setShowAchievements(!showAchievements)} className="w-full flex justify-between items-center text-left p-2 rounded-lg hover:bg-brand-primary">
                 <div>
                    <p className="font-semibold text-sm text-brand-text">Erfolge</p>
                    <p className="text-xs text-brand-text-secondary">{unlockedAchievements} / {definitions.length} freigeschaltet</p>
                </div>
                <ChevronDownIcon className={`w-5 h-5 text-brand-secondary transition-transform ${showAchievements ? 'rotate-180' : ''}`} />
            </button>
            
            {/* Achievements List */}
            {showAchievements && (
                <div className="mt-3 space-y-3 max-h-48 overflow-y-auto pr-2 animate-fade-in">
                    {definitions.map(def => {
                        const status = achievements.find(a => a.id === def.id);
                        const isUnlocked = status?.unlocked || false;
                        return (
                            <div key={def.id} className={`flex items-start gap-3 p-2 rounded-lg ${isUnlocked ? 'bg-brand-accent/10' : 'bg-brand-primary/50'}`}>
                                <TrophyIcon className={`w-8 h-8 flex-shrink-0 ${isUnlocked ? 'text-yellow-400' : 'text-brand-secondary'}`} />
                                <div>
                                    <p className={`font-bold text-sm ${isUnlocked ? 'text-brand-text' : 'text-brand-text-secondary'}`}>{def.name}</p>
                                    <p className="text-xs text-brand-text-secondary">{def.description}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default Gamification;
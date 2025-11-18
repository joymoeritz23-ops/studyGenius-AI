import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import type { GamificationEvent, GamificationState, AchievementDefinition } from '../types';
import { GamificationService } from '../services/gamificationService';
import { useNotifications } from '../components/Notifications';

interface GamificationContextType {
  gamificationState: GamificationState;
  trackEvent: (event: GamificationEvent) => {
    xpGained: number;
    comboMultiplier: number;
  };
  definitions: AchievementDefinition[];
  xpForNextLevel: { currentLevelXp: number, nextLevelXp: number };
}

const GamificationContext = createContext<GamificationContextType | undefined>(undefined);

const gamificationService = new GamificationService();

export const GamificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [gamificationState, setGamificationState] = useState<GamificationState>(gamificationService.getState());
  const [definitions] = useState<AchievementDefinition[]>(gamificationService.getDefinitions());
  const [xpForNextLevel, setXpForNextLevel] = useState(gamificationService.getXpForNextLevel());
  
  const { addNotification } = useNotifications();

  const trackEvent = useCallback((event: GamificationEvent) => {
    const { newLevel, newAchievements, xpGained, comboMultiplier } = gamificationService.trackEvent(event);
    const newState = gamificationService.getState();
    setGamificationState({ ...newState });
    setXpForNextLevel(gamificationService.getXpForNextLevel());
    
    if (newLevel) {
      addNotification('Level Up!', `Glückwunsch, du hast Level ${newLevel} erreicht!`, 'level');
    }
    newAchievements.forEach(ach => {
      addNotification('Erfolg freigeschaltet!', `Du hast den Erfolg "${ach.name}" erhalten.`, 'achievement');
    });
    return { xpGained, comboMultiplier };
  }, [addNotification]);

  // FIX: Rewritten with React.createElement to be compatible with a .ts file extension.
  // The original JSX syntax caused parsing errors because this file is not a .tsx file.
  return React.createElement(
    GamificationContext.Provider,
    { value: { gamificationState, trackEvent, definitions, xpForNextLevel } },
    children
  );
};

export const useGamification = (): GamificationContextType => {
  const context = useContext(GamificationContext);
  if (!context) {
    throw new Error('useGamification must be used within a GamificationProvider');
  }
  return context;
};
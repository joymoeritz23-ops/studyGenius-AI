import React, { useState, useMemo, useEffect } from 'react';
import type { PlanDay, UserProfile } from '../types';
import { generateStudyPlan } from '../services/geminiService';
import { CalendarDaysIcon, SparklesIcon, DocumentCheckIcon, CheckCircleIcon, BrainCircuitIcon } from './icons';
import { useGamification } from '../hooks/useGamification';

interface StudyPlannerProps {
  profile: UserProfile;
  onStartTopic: (topic: string) => void;
  onStartExam: (topic: string) => void;
  planRequest: string | null;
  onPlanRequestHandled: () => void;
}

const StudyPlanner: React.FC<StudyPlannerProps> = ({ profile, onStartTopic, onStartExam, planRequest, onPlanRequestHandled }) => {
  const { trackEvent } = useGamification();
  const [goal, setGoal] = useState('');
  const [timeframe, setTimeframe] = useState('');
  const [plan, setPlan] = useState<PlanDay[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!goal.trim() || !timeframe.trim() || isLoading) return;
    setIsLoading(true);
    setError(null);
    setPlan(null);

    try {
      const result = await generateStudyPlan(goal, timeframe, profile);
      if (result.plan && result.plan.length > 0) {
        // Map response to state structure with IDs and completed status
        const newPlan = result.plan.map(day => ({
          ...day,
          activities: day.activities.map(activityText => ({
            id: crypto.randomUUID(),
            text: activityText,
            completed: false,
          })),
        }));
        setPlan(newPlan);
      } else {
        setError('Der KI-Assistent konnte für dieses Ziel keinen Plan erstellen.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.');
    } finally {
      setIsLoading(false);
    }
  };
  
  useEffect(() => {
    if (planRequest) {
      setGoal(planRequest);
      setTimeframe('in 1 Woche'); // Default timeframe for exam follow-up
      // Use a timeout to allow state to update before generating
      setTimeout(() => {
        handleGenerate();
      }, 0);
      onPlanRequestHandled();
    }
  }, [planRequest, onPlanRequestHandled]);


  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleGenerate();
    }
  };

  const toggleActivity = (dayIndex: number, activityId: string) => {
    if (!plan) return;
    const newPlan = [...plan];
    const day = newPlan[dayIndex];
    const activity = day.activities.find(a => a.id === activityId);
    if (activity) {
      if (!activity.completed) {
        trackEvent('task_completed');
      }
      activity.completed = !activity.completed;
      setPlan(newPlan);
    }
  };

  const resetPlan = () => {
    setPlan(null);
    setGoal('');
    setTimeframe('');
    setError(null);
  };

  const { completedCount, totalCount, progress } = useMemo(() => {
    if (!plan) return { completedCount: 0, totalCount: 0, progress: 0 };
    const allActivities = plan.flatMap(day => day.activities);
    const completed = allActivities.filter(a => a.completed).length;
    const total = allActivities.length;
    return {
      completedCount: completed,
      totalCount: total,
      progress: total > 0 ? (completed / total) * 100 : 0,
    };
  }, [plan]);
  
  const getDayTitle = (dayLabel: string, index: number): string => {
      if (dayLabel.toLowerCase().includes('tag 1') || (index === 0 && !plan)) return 'Heute';
      if (dayLabel.toLowerCase().includes('tag 2') || (index === 1 && !plan)) return 'Morgen';
      return dayLabel;
  }

  return (
    <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
      <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
        <CalendarDaysIcon className="w-6 h-6 text-brand-accent"/>
        Dein smarter Lernplan
      </h3>

      {!plan ? (
        <>
          <p className="text-sm text-brand-text-secondary mb-4">
            Beschreibe dein Lernziel und den Zeitrahmen. GENIUS erstellt dir einen Plan.
          </p>
          <div className="space-y-3">
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="z.B. Physik-Klausur bestehen"
              className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
              disabled={isLoading}
            />
            <input
              type="text"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="z.B. in 2 Wochen"
              className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
              disabled={isLoading}
            />
          </div>
          <button onClick={handleGenerate} disabled={isLoading || !goal.trim() || !timeframe.trim()} className="mt-4 w-full bg-brand-accent text-brand-bg font-bold py-2 px-3 rounded-lg hover:bg-brand-accent-hover transition-colors text-sm disabled:bg-brand-secondary disabled:cursor-not-allowed flex items-center justify-center gap-2">
            <SparklesIcon className="w-5 h-5" />
            {isLoading ? 'Generiere...' : 'Plan erstellen'}
          </button>
          {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
        </>
      ) : (
        <div className="animate-fade-in">
          <div className="w-full bg-brand-primary rounded-full h-2.5 mb-2">
            <div className="bg-brand-accent h-2.5 rounded-full" style={{ width: `${progress}%`, transition: 'width 0.3s ease-in-out' }}></div>
          </div>
          <p className="text-xs text-brand-text-secondary text-right mb-4">{completedCount} / {totalCount} erledigt</p>

          <div className="space-y-4 max-h-64 overflow-y-auto pr-2">
            {plan.map((day, dayIndex) => (
              <div key={day.day}>
                <h4 className="font-bold text-md text-brand-text mb-2">{getDayTitle(day.day, dayIndex)}</h4>
                <ul className="space-y-2">
                  {day.activities.map((activity) => (
                    <li key={activity.id} className="flex items-center gap-3 group bg-brand-primary p-2 rounded-lg">
                      <button onClick={() => toggleActivity(dayIndex, activity.id)} className="p-1" aria-label={`Status für ${activity.text} umschalten`}>
                          {activity.completed 
                           ? <CheckCircleIcon className="w-6 h-6 text-brand-accent" />
                           : <div className="w-6 h-6 rounded-full border-2 border-brand-secondary group-hover:border-brand-accent transition-colors" />
                          }
                      </button>
                      <span className="flex-1 text-sm text-brand-text">
                        {activity.text}
                      </span>
                      <button onClick={() => onStartExam(activity.text)} title="Prüfungsvorbereitung starten" className="p-1.5 rounded-md hover:bg-brand-secondary/50 transition-colors opacity-0 group-hover:opacity-100">
                        <BrainCircuitIcon className="w-5 h-5 text-brand-text-secondary" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <button onClick={resetPlan} className="mt-4 w-full bg-brand-primary text-white font-bold py-2 px-3 rounded-lg hover:bg-brand-secondary/50 transition-colors text-sm">
            Neuen Plan erstellen
          </button>
        </div>
      )}
    </div>
  );
};

export default StudyPlanner;
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { PlayIcon, PauseIcon, RefreshIcon, ClockIcon } from './icons';
import { useGamification } from '../hooks/useGamification';

interface TimerProps {
  onWorkSessionComplete: () => void;
}

type TimerMode = 'Pomodoro' | 'Timeboxing' | 'Flow';
type SessionType = 'Work' | 'Short Break' | 'Long Break';

const POMODORO_DURATIONS = {
    'Work': 25 * 60,
    'Short Break': 5 * 60,
    'Long Break': 15 * 60,
};

const MODES: TimerMode[] = ['Pomodoro', 'Timeboxing', 'Flow'];

const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const Timer: React.FC<TimerProps> = ({ onWorkSessionComplete }) => {
    const { trackEvent } = useGamification();
    const [mode, setMode] = useState<TimerMode>('Pomodoro');
    const [isActive, setIsActive] = useState(false);
    const [sessionType, setSessionType] = useState<SessionType>('Work');
    const [pomodoroCount, setPomodoroCount] = useState(0);
    
    const initialTime = useMemo(() => {
        switch (mode) {
            case 'Pomodoro':
                return POMODORO_DURATIONS[sessionType];
            case 'Timeboxing':
                return 30 * 60;
            case 'Flow':
                return 0;
            default:
                return 25 * 60;
        }
    }, [mode, sessionType]);

    const [timeLeft, setTimeLeft] = useState(initialTime);
    const intervalRef = useRef<number | null>(null);

    useEffect(() => {
        setTimeLeft(initialTime);
    }, [initialTime]);
    
    const handleTimerEnd = () => {
        setIsActive(false);
        if (mode === 'Pomodoro') {
            if (sessionType === 'Work') {
                trackEvent('work_session_completed');
                onWorkSessionComplete();
                const newPomodoroCount = pomodoroCount + 1;
                setPomodoroCount(newPomodoroCount);
                if (newPomodoroCount % 4 === 0) {
                    setSessionType('Long Break');
                } else {
                    setSessionType('Short Break');
                }
            } else {
                setSessionType('Work');
            }
        } else if (mode === 'Timeboxing') {
            trackEvent('work_session_completed');
            onWorkSessionComplete();
        }
    };
    
    useEffect(() => {
        if (isActive) {
            intervalRef.current = window.setInterval(() => {
                if (mode === 'Flow') {
                    setTimeLeft(prev => prev + 1);
                } else {
                    setTimeLeft(prev => {
                        if (prev <= 1) {
                            handleTimerEnd();
                            return 0;
                        }
                        return prev - 1;
                    });
                }
            }, 1000);
        } else {
            if (intervalRef.current) clearInterval(intervalRef.current);
        }
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [isActive, mode, sessionType, pomodoroCount, trackEvent, onWorkSessionComplete]);


    
    const toggleTimer = () => setIsActive(!isActive);

    const resetTimer = () => {
        setIsActive(false);
        if (mode === 'Flow' && timeLeft > 0) {
            trackEvent('work_session_completed');
            onWorkSessionComplete();
        }
        if (mode === 'Pomodoro') {
            setSessionType('Work');
            setPomodoroCount(0);
        }
        setTimeLeft(initialTime);
    };

    const switchMode = (newMode: TimerMode) => {
        resetTimer();
        setMode(newMode);
        if (newMode === 'Pomodoro') {
            setSessionType('Work');
            setPomodoroCount(0);
        }
    };
    
    const progress = mode === 'Flow' || initialTime === 0 ? 0 : ((initialTime - timeLeft) / initialTime) * 100;
    const radius = 80;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <ClockIcon className="w-6 h-6 text-brand-accent"/>
                Multi-Timer-System
            </h3>
            
            <div className="flex justify-center bg-brand-primary p-1 rounded-lg mb-6">
                {MODES.map(m => (
                    <button key={m} onClick={() => switchMode(m)} className={`w-full py-1.5 text-sm font-semibold rounded-md transition-colors ${mode === m ? 'bg-brand-accent text-white' : 'text-brand-text-secondary hover:bg-brand-secondary'}`}>
                        {m}
                    </button>
                ))}
            </div>

            <div className="relative flex flex-col items-center justify-center">
                <svg className="w-52 h-52 transform -rotate-90" viewBox="0 0 200 200">
                    <circle cx="100" cy="100" r={radius} strokeWidth="10" className="stroke-current text-brand-primary" fill="transparent" />
                    <circle
                        cx="100"
                        cy="100"
                        r={radius}
                        strokeWidth="10"
                        className="stroke-current text-brand-accent"
                        fill="transparent"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        style={{ transition: 'stroke-dashoffset 0.5s ease-in-out' }}
                    />
                </svg>
                <div className="absolute flex flex-col items-center">
                    <span className="text-5xl font-bold tracking-tighter text-brand-text">{formatTime(timeLeft)}</span>
                    <span className="text-md text-brand-text-secondary mt-1">{mode === 'Pomodoro' ? sessionType : mode}</span>
                </div>
            </div>
            
            <div className="flex justify-center items-center gap-4 mt-6">
                <button onClick={resetTimer} className="p-2 rounded-full hover:bg-brand-primary transition-colors text-brand-text-secondary" aria-label="Reset Timer">
                    <RefreshIcon className="w-6 h-6"/>
                </button>
                <button onClick={toggleTimer} className="w-16 h-16 bg-brand-accent text-white rounded-full flex items-center justify-center shadow-lg hover:bg-teal-400 transition-transform transform hover:scale-105" aria-label={isActive ? 'Pause Timer' : 'Start Timer'}>
                    {isActive ? <PauseIcon className="w-8 h-8"/> : <PlayIcon className="w-8 h-8 ml-1"/>}
                </button>
                <div className="w-10 h-10"></div>
            </div>
        </div>
    );
};

export default Timer;
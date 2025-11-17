import React, { useState } from 'react';
import type { UserProfile, TestPerformanceLevel, LevelConfig, ExamEvaluation } from '../types';
import { BrainCircuitIcon, XMarkIcon } from './icons';
import MockExam from './MockExam';

interface TestPerformanceOptimizerProps {
    topic: string;
    profile: UserProfile;
    onFinish: () => void;
    onGeneratePlanFromResults: (topics: string[]) => void;
    onGenerateFlashcardsFromResults: (topics: string[]) => void;
}

const LEVEL_CONFIGS: Record<TestPerformanceLevel, LevelConfig> = {
    'TRAININGS-TEST': {
        title: 'Trainings-Test',
        description: 'Baue Vertrauen auf. Nutze deine Notizen und nimm dir Zeit, um die Grundlagen zu festigen.',
        allowNotes: true,
        timeLimit: null,
        showHints: true,
        stressLevel: 'low',
    },
    'ASSISTED-TEST': {
        title: 'Assisted Test',
        description: 'Trainiere deine Geschwindigkeit. Notizen sind noch erlaubt, aber die Zeit wird knapper.',
        allowNotes: true,
        timeLimit: 25 * 60,
        showHints: false,
        stressLevel: 'medium',
    },
    'ECHT-TEST': {
        title: 'Echt-Test',
        description: '100% authentische Prüfungssimulation. Keine Hilfsmittel, realistischer Zeitdruck.',
        allowNotes: false,
        timeLimit: 20 * 60,
        showHints: false,
        stressLevel: 'high',
    },
    'ÜBERRASCHUNGS-TEST': {
        title: 'Überraschungs-Test',
        description: 'Teste deine Flexibilität mit unerwarteten, schwierigen Fragen und neuen Formaten.',
        allowNotes: false,
        timeLimit: 15 * 60,
        showHints: false,
        stressLevel: 'very-high',
    },
};

type OptimizerPhase = 'level_selection' | 'in_exam';

const TestPerformanceOptimizer: React.FC<TestPerformanceOptimizerProps> = (props) => {
    const [phase, setPhase] = useState<OptimizerPhase>('level_selection');
    const [selectedLevel, setSelectedLevel] = useState<LevelConfig | null>(null);

    const startTest = (level: TestPerformanceLevel) => {
        setSelectedLevel(LEVEL_CONFIGS[level]);
        setPhase('in_exam');
    };
    
    const handleExamFinish = () => {
        // After an exam, we go back to level selection to allow for another round
        setPhase('level_selection');
        setSelectedLevel(null);
        // We call the main onFinish only when the user explicitly closes the optimizer
    };

    const renderLevelSelection = () => (
        <div className="p-8">
            <h2 className="text-3xl font-bold text-center mb-2">Test Performance Optimizer</h2>
            <p className="text-center text-brand-text-secondary mb-8">Vorbereitung für: <span className="font-bold text-brand-text">{props.topic}</span></p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {Object.entries(LEVEL_CONFIGS).map(([key, config]) => (
                    <button 
                        key={key}
                        onClick={() => startTest(key as TestPerformanceLevel)}
                        className="bg-brand-primary/50 p-6 rounded-lg text-left hover:bg-brand-primary/80 hover:ring-2 ring-brand-accent transition-all transform hover:-translate-y-1"
                    >
                        <h3 className="text-xl font-bold text-brand-accent">{config.title}</h3>
                        <p className="text-sm text-brand-text-secondary mt-2">{config.description}</p>
                    </button>
                ))}
            </div>

             <p className="text-center text-xs text-brand-text-secondary mt-8">
                Wähle ein Level, um mit der progressiven Prüfungssimulation zu beginnen.
            </p>
        </div>
    );

    return (
        <div className="fixed inset-0 bg-brand-bg/90 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-4xl bg-brand-surface rounded-2xl shadow-2xl relative flex flex-col max-h-[90vh]">
                <button onClick={props.onFinish} className="absolute top-4 right-4 p-2 rounded-full hover:bg-brand-primary z-10" aria-label="Optimizer schließen">
                    <XMarkIcon className="w-6 h-6"/>
                </button>
                
                {phase === 'level_selection' && renderLevelSelection()}

                {phase === 'in_exam' && selectedLevel && (
                    <MockExam
                        {...props}
                        level={selectedLevel}
                        onFinish={handleExamFinish} // Custom handler to return to level selection
                    />
                )}
            </div>
        </div>
    );
};

export default TestPerformanceOptimizer;

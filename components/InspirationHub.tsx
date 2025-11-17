import React, { useState } from 'react';
import { LightBulbIcon, SparklesIcon, ChatBubbleOvalLeftEllipsisIcon, RectangleStackIcon } from './icons';
import { generateInspirationPrompts } from '../services/geminiService';
import type { InspirationPrompt } from '../types';

interface InspirationHubProps {
    onPromptAction: (prompt: string) => void;
    onFlashcardAction: (topic: string) => void;
}

const InspirationHub: React.FC<InspirationHubProps> = ({ onPromptAction, onFlashcardAction }) => {
    const [ageRange, setAgeRange] = useState('14-16');
    const [subjects, setSubjects] = useState('Geschichte, Wissenschaft');
    const [style, setStyle] = useState('Projektbasiertes Lernen');
    const [prompts, setPrompts] = useState<InspirationPrompt[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!ageRange.trim() || !subjects.trim() || !style.trim() || isLoading) return;
        setIsLoading(true);
        setError(null);
        setPrompts([]);

        try {
            const result = await generateInspirationPrompts(ageRange, subjects, style);
            if (result && result.length > 0) {
                setPrompts(result);
            } else {
                setError('Die KI konnte keine Ideen für diese Kriterien generieren. Versuche, sie etwas breiter zu fassen.');
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.');
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <LightBulbIcon className="w-6 h-6 text-brand-accent"/>
                Inspirations-Hub
            </h3>
            
            <div className="space-y-3 mb-4">
                 <input
                    type="text"
                    value={ageRange}
                    onChange={(e) => setAgeRange(e.target.value)}
                    placeholder="Altersgruppe, z.B. 14-16"
                    className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                    disabled={isLoading}
                />
                 <input
                    type="text"
                    value={subjects}
                    onChange={(e) => setSubjects(e.target.value)}
                    placeholder="Fächer, z.B. Mathe, Kunst"
                    className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                    disabled={isLoading}
                />
                 <input
                    type="text"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    placeholder="Lernstil, z.B. Montessori"
                    className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                    disabled={isLoading}
                />
            </div>
             <button onClick={handleGenerate} disabled={isLoading || !ageRange.trim() || !subjects.trim() || !style.trim()} className="w-full bg-brand-accent text-brand-bg font-bold py-2 px-3 rounded-lg hover:bg-brand-accent-hover transition-colors text-sm disabled:bg-brand-secondary disabled:cursor-not-allowed flex items-center justify-center gap-2">
                <SparklesIcon className="w-5 h-5" />
                {isLoading ? 'Generiere...' : '13 Lern-Ideen generieren'}
            </button>
            {error && <p className="text-red-400 text-sm mt-2 text-center">{error}</p>}
            
            {isLoading && (
                <div className="mt-4 space-y-2">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="bg-brand-primary/50 p-3 rounded-lg animate-pulse">
                            <div className="h-4 bg-brand-secondary/50 rounded w-1/3 mb-2"></div>
                            <div className="h-3 bg-brand-secondary/50 rounded w-full"></div>
                        </div>
                    ))}
                </div>
            )}
            
            {prompts.length > 0 && (
                <div className="mt-4 space-y-3 max-h-80 overflow-y-auto pr-2 animate-fade-in">
                    {prompts.map((p) => (
                        <div key={p.id} className="bg-brand-primary/50 p-3 rounded-lg">
                            <p className="font-bold text-sm text-brand-text mb-1">
                                <span className="text-brand-accent">{p.subject}:</span> {p.prompt}
                            </p>
                            <p className="text-xs text-brand-text-secondary mb-2">{p.ageRange}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {p.skills.map((skill, i) => (
                                    <span key={i} className="text-xs bg-brand-secondary/30 text-brand-text-secondary px-2 py-0.5 rounded-full">{skill}</span>
                                ))}
                                <div className="flex-grow"></div>
                                <div className="flex gap-1">
                                     <button onClick={() => onPromptAction(p.prompt)} title="Mit GENIUS vertiefen" className="p-1.5 rounded-md hover:bg-brand-secondary/50 transition-colors">
                                        <ChatBubbleOvalLeftEllipsisIcon className="w-4 h-4 text-brand-text-secondary" />
                                    </button>
                                     <button onClick={() => onFlashcardAction(p.prompt)} title="Lernkarten erstellen" className="p-1.5 rounded-md hover:bg-brand-secondary/50 transition-colors">
                                        <RectangleStackIcon className="w-4 h-4 text-brand-text-secondary" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default InspirationHub;
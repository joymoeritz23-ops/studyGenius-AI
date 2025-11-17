import React, { useState } from 'react';
import type { Flashcard, UserProfile } from '../types';
import { generateFlashcards } from '../services/geminiService';
import { SparklesIcon, ChevronLeftIcon, ChevronRightIcon, SwitchHorizontalIcon } from './icons';
import { useGamification } from '../hooks/useGamification';

interface SmartFlashcardsProps {
    profile: UserProfile;
}

const SmartFlashcards: React.FC<SmartFlashcardsProps> = ({ profile }) => {
    const { trackEvent } = useGamification();
    const [topic, setTopic] = useState('');
    const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Learning session state
    const [inSession, setInSession] = useState(false);
    const [currentCardIndex, setCurrentCardIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [animationKey, setAnimationKey] = useState(0);

    const handleGenerate = async () => {
        if (!topic.trim() || isLoading) return;
        setIsLoading(true);
        setError(null);
        setFlashcards([]);
        setInSession(false);

        try {
            const result = await generateFlashcards(topic, profile);
            if (result.cards && result.cards.length > 0) {
                setFlashcards(result.cards);
                trackEvent('flashcards_generated');
            } else {
                setError('Die KI konnte keine Karteikarten für dieses Thema erstellen.');
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.');
        } finally {
            setIsLoading(false);
        }
    };
    
    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleGenerate();
        }
    };

    const startSession = () => {
        if (flashcards.length === 0) return;
        setInSession(true);
        setCurrentCardIndex(0);
        setIsFlipped(false);
        setAnimationKey(prev => prev + 1);
    };

    const nextCard = () => {
        if (currentCardIndex < flashcards.length - 1) {
            setCurrentCardIndex(prev => prev + 1);
            setIsFlipped(false);
            setAnimationKey(prev => prev + 1);
        }
    };
    
    const prevCard = () => {
        if (currentCardIndex > 0) {
            setCurrentCardIndex(prev => prev - 1);
            setIsFlipped(false);
            setAnimationKey(prev => prev + 1);
        }
    };

    const flipCard = () => {
        setIsFlipped(!isFlipped);
        setAnimationKey(prev => prev + 1);
    };
    
    const restart = () => {
        setFlashcards([]);
        setInSession(false);
        setTopic('');
        setError(null);
    }

    const currentCard = flashcards[currentCardIndex];

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg min-h-[300px] flex flex-col justify-between">
            <div>
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <SparklesIcon className="w-6 h-6 text-brand-accent"/>
                    Smarte KI-Karteikarten
                </h3>

                {!inSession && (
                    <>
                        <p className="text-sm text-brand-text-secondary mb-4">
                            Gib ein Thema ein und lass GENIUS Lernkarten für dich erstellen.
                        </p>
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder="z.B. Integralrechnung"
                                className="flex-1 bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                                disabled={isLoading}
                            />
                            <button onClick={handleGenerate} disabled={isLoading || !topic.trim()} className="bg-brand-accent text-white font-bold py-2 px-3 rounded-lg hover:bg-teal-400 transition-colors text-sm disabled:bg-brand-secondary disabled:cursor-not-allowed">
                                {isLoading ? '...' : 'Go'}
                            </button>
                        </div>
                        {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
                    </>
                )}

                {inSession && currentCard && (
                    <div className="flex flex-col items-center justify-center">
                        <div key={animationKey} className="w-full h-32 bg-brand-primary rounded-lg flex items-center justify-center p-4 text-center cursor-pointer mb-4 animate-fade-in" onClick={flipCard}>
                            <p className="text-brand-text">{isFlipped ? currentCard.answer : currentCard.question}</p>
                        </div>
                         <p className="text-sm text-brand-text-secondary mb-2">{currentCardIndex + 1} / {flashcards.length}</p>
                    </div>
                )}
            </div>

            <div className="mt-4">
                {!inSession && flashcards.length > 0 && !isLoading && (
                     <div className="text-center animate-fade-in">
                        <p className="text-brand-text-secondary mb-2">Bereit zum Lernen?</p>
                        <button onClick={startSession} className="bg-brand-accent text-white font-bold py-2 px-6 rounded-lg hover:bg-teal-400 transition-colors w-full">
                            Lernsession starten
                        </button>
                    </div>
                )}
                
                {inSession && (
                    <>
                        <div className="flex items-center justify-between mb-4">
                            <button onClick={prevCard} disabled={currentCardIndex === 0} className="p-2 rounded-full hover:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed">
                                <ChevronLeftIcon className="w-6 h-6 text-brand-text"/>
                            </button>
                            <button onClick={flipCard} className="flex items-center gap-2 bg-brand-secondary text-white font-bold py-2 px-4 rounded-lg hover:bg-brand-primary transition-colors text-sm">
                                <SwitchHorizontalIcon className="w-5 h-5"/>
                                Umdrehen
                            </button>
                            <button onClick={nextCard} disabled={currentCardIndex === flashcards.length - 1} className="p-2 rounded-full hover:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed">
                                <ChevronRightIcon className="w-6 h-6 text-brand-text"/>
                            </button>
                        </div>

                        {currentCardIndex === flashcards.length - 1 && (
                            <button onClick={restart} className="bg-brand-primary text-white font-bold py-2 px-6 rounded-lg hover:bg-brand-secondary transition-colors w-full text-sm">
                                Neue Karten erstellen
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default SmartFlashcards;

import React, { useState, useEffect, useCallback } from 'react';
import type { UserProfile, FeynmanFlashcard } from '../types';
import { generateFeynmanConcepts, generateFeynmanCard } from '../services/geminiService';
import { saveFlashcards } from '../services/flashcardService';
import { SparklesIcon, XMarkIcon, BrainCircuitIcon } from './icons';
import { useGamification } from '../hooks/useGamification';
import { useNotifications } from './Notifications';

interface FeynmanFlashcardGeneratorProps {
    profile: UserProfile;
    onClose: () => void;
    onDeckCreated: () => void;
    initialTopic?: string | null;
}

type GenerationPhase = 'setup' | 'concept_review' | 'card_generation' | 'deck_preview' | 'saving';

const FeynmanFlashcardGenerator: React.FC<FeynmanFlashcardGeneratorProps> = ({ profile, onClose, onDeckCreated, initialTopic }) => {
    const { trackEvent } = useGamification();
    const { addNotification } = useNotifications();

    const [phase, setPhase] = useState<GenerationPhase>('setup');
    const [topic, setTopic] = useState(initialTopic || '');
    const [goal, setGoal] = useState('Tiefes Verständnis erlangen');
    const [concepts, setConcepts] = useState<string[]>([]);
    const [generatedCards, setGeneratedCards] = useState<FeynmanFlashcard[]>([]);
    const [currentCardIndex, setCurrentCardIndex] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleStartConceptGeneration = useCallback(async () => {
        if (!topic.trim()) return;
        setIsLoading(true);
        setError(null);
        try {
            const fetchedConcepts = await generateFeynmanConcepts(topic, profile);
            setConcepts(fetchedConcepts);
            setPhase('concept_review');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Fehler beim Extrahieren der Konzepte.');
        } finally {
            setIsLoading(false);
        }
    }, [topic, profile]);
    
    useEffect(() => {
        if (initialTopic) {
            handleStartConceptGeneration();
        }
    }, [initialTopic, handleStartConceptGeneration]);
    
    const startCardGeneration = useCallback(() => {
        setPhase('card_generation');
        setCurrentCardIndex(0);
        setGeneratedCards([]);
    }, []);

    useEffect(() => {
        if (phase === 'card_generation' && currentCardIndex < concepts.length) {
            const generateNextCard = async () => {
                 setIsLoading(true);
                 setError(null);
                 try {
                    const newCard = await generateFeynmanCard(concepts[currentCardIndex], topic, profile);
                    setGeneratedCards(prev => [...prev, newCard]);
                    setCurrentCardIndex(prev => prev + 1);
                 } catch (e) {
                    setError(`Fehler bei Konzept "${concepts[currentCardIndex]}": ${e instanceof Error ? e.message : 'Unbekannt'}`);
                    // Optional: stop or skip faulty card
                    setCurrentCardIndex(prev => prev + 1); // Skip to next
                 } finally {
                     setIsLoading(false);
                 }
            };
            generateNextCard();
        } else if (phase === 'card_generation' && currentCardIndex >= concepts.length) {
            setPhase('deck_preview');
        }
    }, [phase, currentCardIndex, concepts, topic, profile]);

    const handleSaveDeck = async () => {
        setPhase('saving');
        setIsLoading(true);
        setError(null);
        try {
            const deckName = `Deep Dive: ${topic}`;
            // For Feynman cards, the "question" is the concept itself
            const simpleCards = concepts.map(c => ({ question: c, answer: '' }));
            await saveFlashcards(deckName, simpleCards, generatedCards);
            trackEvent('flashcards_generated');
            addNotification('Erfolg!', `Dein neues Deep Dive Deck "${deckName}" wurde erstellt!`);
            onDeckCreated();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Fehler beim Speichern des Decks.');
            setPhase('deck_preview'); // Go back to preview if saving fails
        } finally {
            setIsLoading(false);
        }
    };


    const renderContent = () => {
        switch (phase) {
            case 'setup':
                return (
                    <>
                        <h3 className="text-xl font-bold mb-2">Thema definieren</h3>
                        <p className="text-sm text-brand-text-secondary mb-4">Was möchtest du wirklich bis ins Detail verstehen?</p>
                        <input
                            type="text"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="z.B. Quantenverschränkung"
                            className="w-full bg-brand-bg border border-brand-primary rounded-lg py-2 px-3 mb-4 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"
                        />
                        <button onClick={handleStartConceptGeneration} disabled={isLoading || !topic.trim()} className="w-full bg-brand-accent text-brand-bg font-bold py-3 px-4 rounded-lg hover:bg-brand-accent-hover transition-colors disabled:bg-brand-secondary disabled:cursor-not-allowed">
                            {isLoading ? 'Analysiere...' : 'Kernkonzepte extrahieren'}
                        </button>
                    </>
                );
            case 'concept_review':
                 return (
                    <>
                        <h3 className="text-xl font-bold mb-2">Kernkonzepte für "{topic}"</h3>
                        <p className="text-sm text-brand-text-secondary mb-4">GENIUS hat diese Kernkonzepte identifiziert. Du kannst sie bei Bedarf anpassen.</p>
                        <div className="space-y-2 max-h-60 overflow-y-auto p-2 bg-brand-bg rounded-md mb-4">
                            {concepts.map((concept, index) => (
                                <div key={index} className="flex items-center gap-2">
                                    <input type="text" value={concept} 
                                        onChange={(e) => {
                                            const newConcepts = [...concepts];
                                            newConcepts[index] = e.target.value;
                                            setConcepts(newConcepts);
                                        }}
                                        className="flex-grow bg-brand-primary border-none rounded py-1 px-2 text-sm"
                                    />
                                    <button onClick={() => setConcepts(concepts.filter((_, i) => i !== index))} className="p-1 text-red-400 hover:bg-red-500/20 rounded-full">
                                        <XMarkIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <button onClick={startCardGeneration} className="w-full bg-brand-accent text-brand-bg font-bold py-3 px-4 rounded-lg hover:bg-brand-accent-hover transition-colors">
                            Feynman-Karten generieren
                        </button>
                    </>
                );
            case 'card_generation':
                return (
                     <div className="text-center">
                        <SparklesIcon className="w-12 h-12 text-brand-accent mx-auto animate-pulse mb-4" />
                        <h3 className="text-xl font-bold mb-2">Erstelle Feynman-Karten...</h3>
                        <p className="text-brand-text-secondary">Verarbeite Konzept {currentCardIndex} von {concepts.length}:</p>
                        <p className="font-semibold mt-1">{concepts[currentCardIndex-1]}</p>
                        <div className="w-full bg-brand-primary rounded-full h-2.5 mt-4">
                            <div className="bg-brand-accent h-2.5 rounded-full" style={{ width: `${(currentCardIndex / concepts.length) * 100}%`, transition: 'width 0.5s ease-in-out' }}></div>
                        </div>
                    </div>
                );
            case 'deck_preview':
                 return (
                    <>
                        <h3 className="text-xl font-bold mb-2">Vorschau: Deep Dive Deck</h3>
                        <p className="text-sm text-brand-text-secondary mb-4">Überprüfe die generierten Karten, bevor du das Deck speicherst.</p>
                        <div className="space-y-3 max-h-72 overflow-y-auto pr-2">
                            {generatedCards.map((card, index) => (
                                <details key={index} className="bg-brand-primary/50 p-3 rounded-lg group">
                                    <summary className="font-semibold text-brand-text cursor-pointer list-none flex justify-between items-center">
                                        {concepts[index]}
                                        <span className="text-xs text-brand-text-secondary group-open:hidden">Details anzeigen</span>
                                    </summary>
                                    <div className="mt-2 pt-2 border-t border-brand-secondary/50 text-sm space-y-1">
                                        <p><strong>Einfach erklärt:</strong> {card.feynmanSimplification}</p>
                                        <p><strong>Analogie:</strong> {card.realWorldAnalogy}</p>
                                    </div>
                                </details>
                            ))}
                        </div>
                         <button onClick={handleSaveDeck} className="mt-4 w-full bg-brand-accent text-brand-bg font-bold py-3 px-4 rounded-lg hover:bg-brand-accent-hover transition-colors">
                            Deck speichern
                        </button>
                    </>
                );
            case 'saving':
                return (
                     <div className="text-center">
                        <SparklesIcon className="w-12 h-12 text-brand-accent mx-auto animate-pulse mb-4" />
                        <h3 className="text-xl font-bold mb-2">Speichere Deck...</h3>
                        <p className="text-brand-text-secondary">Dein neues Wissen wird in der Datenbank verankert.</p>
                    </div>
                )
        }
    }

    return (
        <div className="fixed inset-0 bg-brand-bg/90 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-lg bg-brand-surface rounded-2xl shadow-2xl p-6 relative">
                 <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-full hover:bg-brand-primary" aria-label="Schließen">
                    <XMarkIcon className="w-6 h-6"/>
                </button>
                <div className="flex items-center gap-3 mb-4">
                    <BrainCircuitIcon className="w-8 h-8 text-brand-accent"/>
                    <h2 className="text-2xl font-bold">Feynman "Deep Dive"</h2>
                </div>
                {error && <p className="text-red-400 text-sm mb-4 bg-red-500/10 p-2 rounded-md">{error}</p>}
                {renderContent()}
            </div>
        </div>
    );
};

export default FeynmanFlashcardGenerator;
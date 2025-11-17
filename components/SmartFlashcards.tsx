import React, { useState, useEffect, useCallback } from 'react';
import type { Flashcard, FlashcardWithId, FlashcardDeck, UserProfile, FeynmanFlashcard } from '../types';
import { generateFlashcards } from '../services/geminiService';
import { getFlashcardDecks, saveFlashcards } from '../services/flashcardService';
import { SparklesIcon, ChevronLeftIcon, ChevronRightIcon, SwitchHorizontalIcon, BookOpenIcon, CollectionIcon, BrainCircuitIcon, XMarkIcon } from './icons';
import { useGamification } from '../hooks/useGamification';
import { useNotifications } from './Notifications';
import FeynmanFlashcardGenerator from './FeynmanFlashcardGenerator';

interface SmartFlashcardsProps {
    profile: UserProfile;
    initialTopic: string | null;
    onInitialTopicHandled: () => void;
    flashcardRequest: string | null;
    onFlashcardRequestHandled: () => void;
}

const SmartFlashcards: React.FC<SmartFlashcardsProps> = ({ profile, initialTopic, onInitialTopicHandled, flashcardRequest, onFlashcardRequestHandled }) => {
    const { trackEvent } = useGamification();
    const { addNotification } = useNotifications();
    const [topic, setTopic] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Deck management
    const [decks, setDecks] = useState<FlashcardDeck[]>([]);
    const [isFetchingDecks, setIsFetchingDecks] = useState(true);

    // Learning session state
    const [activeDeck, setActiveDeck] = useState<FlashcardDeck | null>(null);
    const [currentCards, setCurrentCards] = useState<FlashcardWithId[]>([]);
    const [currentCardIndex, setCurrentCardIndex] = useState(0);
    const [isFlipped, setIsFlipped] = useState(false);
    const [animationKey, setAnimationKey] = useState(0);
    
    // Feynman "Deep Dive" mode state
    const [isFeynmanMode, setIsFeynmanMode] = useState(false);
    const [feynmanInitialTopic, setFeynmanInitialTopic] = useState<string | null>(null);
    const [feynmanCardView, setFeynmanCardView] = useState<keyof FeynmanFlashcard | null>(null);


    const fetchDecks = useCallback(async () => {
        setIsFetchingDecks(true);
        try {
            const fetchedDecks = await getFlashcardDecks();
            setDecks(fetchedDecks);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Fehler beim Laden der Decks.');
        } finally {
            setIsFetchingDecks(false);
        }
    }, []);

    useEffect(() => {
        fetchDecks();
    }, [fetchDecks]);
    
    const generateAndSave = useCallback(async (topicToGenerate: string) => {
        if (!topicToGenerate.trim() || isLoading) return;
        setIsLoading(true);
        setError(null);

        try {
            const result = await generateFlashcards(topicToGenerate, profile);
            if (result.cards && result.cards.length > 0) {
                const deckName = topicToGenerate.length > 40 ? `Inspiration: ${topicToGenerate.substring(0, 37)}...` : `Inspiration: ${topicToGenerate}`;
                await saveFlashcards(deckName, result.cards, null);
                addNotification('Erfolg!', `Neues Deck "${deckName}" wurde gespeichert.`);
                trackEvent('flashcards_generated');
                setTopic('');
                await fetchDecks(); 
            } else {
                setError('Die KI konnte keine Karteikarten für dieses Thema erstellen.');
                addNotification('Fehler', 'Konnte keine Karteikarten erstellen.', 'level');
            }
        } catch (e) {
            const errorMessage = e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.';
            setError(errorMessage);
            addNotification('Fehler', errorMessage, 'level');
        } finally {
            setIsLoading(false);
        }
    }, [profile, isLoading, addNotification, trackEvent, fetchDecks]);

    const handleGenerate = () => {
        generateAndSave(topic);
    };

    useEffect(() => {
        if (initialTopic) {
            generateAndSave(initialTopic);
            onInitialTopicHandled();
        }
    }, [initialTopic, onInitialTopicHandled, generateAndSave]);

    useEffect(() => {
        if (flashcardRequest) {
            setFeynmanInitialTopic(flashcardRequest);
            setIsFeynmanMode(true);
            onFlashcardRequestHandled();
        }
    }, [flashcardRequest, onFlashcardRequestHandled]);

    
    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleGenerate();
        }
    };

    const startSession = (deck: FlashcardDeck) => {
        if (!deck.flashcards || deck.flashcards.length === 0) return;
        setActiveDeck(deck);
        setCurrentCards(deck.flashcards);
        setCurrentCardIndex(0);
        setIsFlipped(false);
        setFeynmanCardView(null);
        setAnimationKey(prev => prev + 1);
    };

    const nextCard = () => {
        if (currentCardIndex < currentCards.length - 1) {
            setCurrentCardIndex(prev => prev + 1);
            setIsFlipped(false);
            setFeynmanCardView(null);
            setAnimationKey(prev => prev + 1);
        }
    };
    
    const prevCard = () => {
        if (currentCardIndex > 0) {
            setCurrentCardIndex(prev => prev - 1); // FIX: was prev + 1
            setIsFlipped(false);
            setFeynmanCardView(null);
            setAnimationKey(prev => prev + 1);
        }
    };

    const flipCard = () => {
        setIsFlipped(!isFlipped);
        setFeynmanCardView(null);
        setAnimationKey(prev => prev + 1);
    };
    
    const endSession = () => {
        setActiveDeck(null);
        setCurrentCards([]);
        fetchDecks(); // Refresh in case decks were updated elsewhere
    }

    const currentCard = currentCards[currentCardIndex];
    const isFeynmanCard = !!currentCard?.feynman_data;

    const renderDeckSelection = () => (
        <>
            <button 
                onClick={() => setIsFeynmanMode(true)}
                className="w-full text-left flex items-center gap-3 p-3 mb-4 rounded-lg bg-gradient-to-r from-brand-accent/20 to-brand-primary/20 hover:from-brand-accent/30 hover:to-brand-primary/30 transition-all transform hover:scale-[1.02]">
                <BrainCircuitIcon className="w-8 h-8 text-brand-accent flex-shrink-0" />
                <div>
                    <span className="font-bold text-brand-text">Deep Dive starten</span>
                    <p className="text-xs text-brand-text-secondary">Komplexe Themen meistern mit der Feynman-Methode</p>
                </div>
            </button>

            <div className="w-full text-center mb-4">
                <span className="text-xs text-brand-text-secondary">ODER</span>
            </div>
        
            <p className="text-sm text-brand-text-secondary mb-4">
                Wähle ein Deck zum schnellen Wiederholen oder erstelle neue Standard-Karten.
            </p>
            <div className="space-y-2 max-h-40 overflow-y-auto pr-2 mb-4">
                {isFetchingDecks ? (
                    <p className="text-sm text-brand-text-secondary">Lade Decks...</p>
                ) : decks.length > 0 ? (
                    decks.map(deck => (
                        <button key={deck.id} onClick={() => startSession(deck)} className="w-full text-left flex items-center gap-3 p-2 rounded-lg bg-brand-primary hover:bg-brand-secondary transition-colors">
                            <CollectionIcon className="w-5 h-5 text-brand-accent flex-shrink-0" />
                            <span className="text-sm text-brand-text truncate">{deck.deck_name}</span>
                            <span className="ml-auto text-xs text-brand-text-secondary">{deck.flashcards?.length || 0}</span>
                        </button>
                    ))
                ) : (
                    <p className="text-sm text-brand-text-secondary text-center p-2">Noch keine Decks gespeichert.</p>
                )}
            </div>
            <div className="flex items-center gap-2 pt-4 border-t border-brand-primary">
                <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Schnelle Karten erstellen..."
                    className="flex-1 bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                    disabled={isLoading}
                />
                <button onClick={handleGenerate} disabled={isLoading || !topic.trim()} className="bg-brand-accent text-brand-bg font-bold py-2 px-3 rounded-lg hover:bg-brand-accent-hover transition-colors text-sm disabled:bg-brand-secondary disabled:cursor-not-allowed">
                    {isLoading ? '...' : 'Go'}
                </button>
            </div>
            {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
        </>
    );

    const feynmanCardSections: { key: keyof FeynmanFlashcard; label: string }[] = [
        { key: 'complexDefinition', label: 'Komplexe Definition' },
        { key: 'feynmanSimplification', label: 'Einfach erklärt' },
        { key: 'realWorldAnalogy', label: 'Alltags-Analogie' },
        { key: 'visualMemoryHook', label: 'Visueller Anker' },
    ];
    
    const renderFeynmanLearningSession = () => (
        <div className="flex flex-col h-full">
            <h4 className="text-md font-bold text-brand-text mb-2 truncate" title={activeDeck?.deck_name}>{activeDeck?.deck_name}</h4>
            <div key={animationKey} className="w-full bg-brand-primary rounded-lg p-4 text-center mb-2 animate-fade-in flex-grow flex flex-col justify-center">
                <p className="text-lg font-semibold text-brand-text mb-2">{currentCard.feynman_data?.testQuestion}</p>
                 {feynmanCardView && (
                    <div className="mt-2 p-3 bg-brand-bg/50 rounded-md">
                        <p className="text-sm text-brand-text-secondary font-bold">{feynmanCardSections.find(s => s.key === feynmanCardView)?.label}</p>
                        <p className="text-brand-text">{currentCard.feynman_data?.[feynmanCardView]}</p>
                    </div>
                 )}
            </div>
             <div className="grid grid-cols-2 gap-2 mb-2">
                {feynmanCardSections.map(section => (
                    <button key={section.key} onClick={() => setFeynmanCardView(section.key)} 
                    className={`text-xs p-2 rounded-md transition-colors ${feynmanCardView === section.key ? 'bg-brand-accent text-brand-bg font-bold' : 'bg-brand-secondary/30 hover:bg-brand-secondary/50'}`}>
                        {section.label}
                    </button>
                ))}
            </div>

            <p className="text-sm text-brand-text-secondary mb-2 text-center">{currentCardIndex + 1} / {currentCards.length}</p>
            
            <div className="flex items-center justify-between">
                <button onClick={prevCard} disabled={currentCardIndex === 0} className="p-2 rounded-full hover:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed">
                    <ChevronLeftIcon className="w-6 h-6 text-brand-text"/>
                </button>
                 <button onClick={endSession} className="bg-brand-primary text-brand-bg font-bold py-2 px-6 rounded-lg hover:bg-brand-secondary/50 transition-colors text-sm">
                    Zur Deck-Auswahl
                </button>
                <button onClick={nextCard} disabled={currentCardIndex === currentCards.length - 1} className="p-2 rounded-full hover:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed">
                    <ChevronRightIcon className="w-6 h-6 text-brand-text"/>
                </button>
            </div>
        </div>
    );
    

    const renderStandardLearningSession = () => (
         <div className="flex flex-col h-full">
            <h4 className="text-md font-bold text-brand-text mb-2 truncate" title={activeDeck?.deck_name}>{activeDeck?.deck_name}</h4>
            <div 
                key={animationKey} 
                className="w-full h-32 bg-brand-primary rounded-lg flex items-center justify-center p-4 text-center cursor-pointer mb-2 animate-fade-in flex-grow" 
                onClick={flipCard}
            >
                <p className="text-brand-text">{isFlipped ? currentCard.answer : currentCard.question}</p>
            </div>
            <p className="text-sm text-brand-text-secondary mb-2 text-center">{currentCardIndex + 1} / {currentCards.length}</p>
            
            <div className="flex items-center justify-between">
                <button onClick={prevCard} disabled={currentCardIndex === 0} className="p-2 rounded-full hover:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed">
                    <ChevronLeftIcon className="w-6 h-6 text-brand-text"/>
                </button>
                <button onClick={flipCard} className="flex items-center gap-2 bg-brand-secondary text-brand-bg font-bold py-2 px-4 rounded-lg hover:bg-brand-primary transition-colors text-sm">
                    <SwitchHorizontalIcon className="w-5 h-5"/>
                    Umdrehen
                </button>
                <button onClick={nextCard} disabled={currentCardIndex === currentCards.length - 1} className="p-2 rounded-full hover:bg-brand-primary disabled:opacity-50 disabled:cursor-not-allowed">
                    <ChevronRightIcon className="w-6 h-6 text-brand-text"/>
                </button>
            </div>
             <button onClick={endSession} className="mt-4 bg-brand-primary text-brand-bg font-bold py-2 px-6 rounded-lg hover:bg-brand-secondary/50 transition-colors w-full text-sm">
                Zur Deck-Auswahl
            </button>
        </div>
    );

    const renderLearningSession = () => {
        return isFeynmanCard ? renderFeynmanLearningSession() : renderStandardLearningSession();
    };

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg min-h-[300px] flex flex-col">
             {isFeynmanMode && (
                <FeynmanFlashcardGenerator 
                    profile={profile}
                    initialTopic={feynmanInitialTopic}
                    onClose={() => {
                        setIsFeynmanMode(false);
                        setFeynmanInitialTopic(null);
                    }}
                    onDeckCreated={() => {
                        setIsFeynmanMode(false);
                        setFeynmanInitialTopic(null);
                        fetchDecks();
                    }}
                />
            )}
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <SparklesIcon className="w-6 h-6 text-brand-accent"/>
                Smarte KI-Karteikarten
            </h3>

            <div className="flex-grow flex flex-col">
                {activeDeck ? renderLearningSession() : renderDeckSelection()}
            </div>
        </div>
    );
};

export default SmartFlashcards;
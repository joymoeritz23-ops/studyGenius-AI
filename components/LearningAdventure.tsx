import React, { useState, useEffect } from 'react';
import type { UserProfile, LearningQuest, QuestChapter, QuestQuestion } from '../types';
import { generateLearningQuestChain } from '../services/geminiService';
import { useGamification } from '../hooks/useGamification';
import { XMarkIcon, SparklesIcon, ShieldCheckIcon } from './icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface LearningAdventureProps {
    topic: string;
    profile: UserProfile;
    onFinish: (options?: { createFlashcards?: boolean }) => void;
}

type AdventurePhase = 'loading' | 'intro' | 'chapter_intro' | 'question' | 'feedback' | 'summary' | 'error';

const LearningAdventure: React.FC<LearningAdventureProps> = ({ topic, profile, onFinish }) => {
    const { trackEvent, gamificationState } = useGamification();
    const [phase, setPhase] = useState<AdventurePhase>('loading');
    const [quest, setQuest] = useState<LearningQuest | null>(null);
    const [error, setError] = useState<string | null>(null);

    const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

    const [userAnswer, setUserAnswer] = useState('');
    const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null);
    const [lastXpGained, setLastXpGained] = useState(0);

    useEffect(() => {
        const fetchQuest = async () => {
            try {
                const fetchedQuest = await generateLearningQuestChain(topic, profile);
                setQuest(fetchedQuest);
                setPhase('intro');
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Konnte das Abenteuer nicht erstellen.');
                setPhase('error');
            }
        };
        fetchQuest();
    }, [topic, profile]);

    const currentChapter = quest?.chapters[currentChapterIndex];
    const currentQuestion = currentChapter?.questions[currentQuestionIndex];

    const handleNext = () => {
        if (!quest) return;

        if (phase === 'intro') {
            setPhase('chapter_intro');
        } else if (phase === 'chapter_intro') {
            setPhase('question');
        } else if (phase === 'feedback') {
            const nextQuestionIndex = currentQuestionIndex + 1;
            if (currentChapter && nextQuestionIndex < currentChapter.questions.length) {
                setCurrentQuestionIndex(nextQuestionIndex);
                setUserAnswer('');
                setIsAnswerCorrect(null);
                setPhase('question');
            } else {
                const nextChapterIndex = currentChapterIndex + 1;
                if (nextChapterIndex < quest.chapters.length) {
                    setCurrentChapterIndex(nextChapterIndex);
                    setCurrentQuestionIndex(0);
                    setUserAnswer('');
                    setIsAnswerCorrect(null);
                    setPhase('chapter_intro');
                } else {
                    trackEvent('quest_completed');
                    setPhase('summary');
                }
            }
        }
    };

    const handleAnswerSubmit = () => {
        if (!currentQuestion) return;

        const isCorrect = userAnswer.trim().toLowerCase() === currentQuestion.correctAnswer.trim().toLowerCase();
        setIsAnswerCorrect(isCorrect);
        
        let eventType: 'easy_question_correct' | 'medium_question_correct' | 'boss_question_correct' | 'question_incorrect' = 'question_incorrect';
        if (isCorrect) {
           if (currentChapterIndex === 0) eventType = 'easy_question_correct';
           else if (currentChapterIndex === 1) eventType = 'medium_question_correct';
           else eventType = 'boss_question_correct';
        }
        
        trackEvent(eventType);
        setPhase('feedback');
    };

    const renderLoading = () => (
        <div className="text-center">
            <SparklesIcon className="w-12 h-12 text-brand-accent mx-auto animate-pulse mb-4" />
            <h2 className="text-2xl font-bold">Lern-Abenteuer wird geschmiedet...</h2>
            <p className="text-brand-text-secondary mt-2">GENIUS entwirft eine epische Quest für dich zum Thema "{topic}".</p>
        </div>
    );
    
    const renderIntro = () => (
        <div className="text-center max-w-2xl mx-auto">
            <ShieldCheckIcon className="w-16 h-16 text-brand-accent mx-auto mb-4" />
            <h2 className="text-3xl font-bold mb-2">Abenteuer: {quest?.topic}</h2>
            <div className="prose prose-invert mx-auto">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{quest?.introduction || ''}</ReactMarkdown>
            </div>
            <button onClick={handleNext} className="mt-8 bg-brand-accent text-brand-bg font-bold py-3 px-8 rounded-lg hover:bg-brand-accent-hover text-lg">
                Abenteuer beginnen!
            </button>
        </div>
    );
    
    const renderChapterIntro = () => (
        <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold mb-2">Kapitel {currentChapterIndex + 1}: {currentChapter?.title}</h2>
            <div className="prose prose-invert mx-auto">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{currentChapter?.intro || ''}</ReactMarkdown>
            </div>
            <button onClick={handleNext} className="mt-6 bg-brand-primary text-brand-text font-bold py-2 px-6 rounded-lg hover:bg-brand-secondary">
                Herausforderung annehmen
            </button>
        </div>
    );

    const renderQuestion = () => (
        <div className="w-full max-w-2xl mx-auto">
            <p className="text-sm text-brand-text-secondary mb-2">Frage {currentQuestionIndex + 1} / {currentChapter?.questions.length}</p>
            <p className="text-xl font-semibold mb-4">{currentQuestion?.questionText}</p>
            {currentQuestion?.type === 'multiple-choice' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentQuestion.options?.map((option, index) => (
                        <button key={index} onClick={() => setUserAnswer(option)} className={`p-4 rounded-lg border-2 text-left ${userAnswer === option ? 'bg-brand-accent/20 border-brand-accent' : 'bg-brand-surface border-brand-primary hover:border-brand-secondary'}`}>
                            {option}
                        </button>
                    ))}
                </div>
            ) : (
                <textarea
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    rows={4}
                    className="w-full bg-brand-bg border border-brand-primary rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-brand-accent"
                    placeholder="Deine Antwort..."
                />
            )}
            <button onClick={handleAnswerSubmit} disabled={!userAnswer.trim()} className="mt-6 w-full bg-brand-accent text-brand-bg font-bold py-3 rounded-lg hover:bg-brand-accent-hover disabled:bg-brand-secondary">
                Antwort bestätigen
            </button>
        </div>
    );
    
    const renderFeedback = () => (
        <div className={`text-center max-w-lg mx-auto p-6 rounded-lg ${isAnswerCorrect ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
            {isAnswerCorrect ? (
                <>
                    <h2 className="text-2xl font-bold text-green-300">Richtig!</h2>
                    <p className="mt-2">Super gemacht! Du hast die Herausforderung gemeistert.</p>
                    {gamificationState.comboCounter > 1 && (
                         <p className="text-lg font-bold text-orange-400 mt-2 animate-bounce">🔥 COMBO x{gamificationState.comboCounter}!</p>
                    )}
                </>
            ) : (
                <>
                    <h2 className="text-2xl font-bold text-red-300">Knapp daneben!</h2>
                    <p className="mt-2">Kein Problem, Fehler sind Teil des Lernens. Die richtige Antwort war:</p>
                    <p className="font-semibold mt-2 p-2 bg-black/20 rounded-md">{currentQuestion?.correctAnswer}</p>
                </>
            )}
            <button onClick={handleNext} className="mt-6 bg-brand-primary text-brand-text font-bold py-2 px-6 rounded-lg hover:bg-brand-secondary">
                Weiter
            </button>
        </div>
    );

    const renderSummary = () => (
         <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold mb-2 text-yellow-400">Abenteuer abgeschlossen!</h2>
            <div className="prose prose-invert mx-auto mb-6">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{quest?.summary || ''}</ReactMarkdown>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
                 <button onClick={() => onFinish({ createFlashcards: true })} className="bg-brand-primary text-brand-text font-bold py-3 px-6 rounded-lg hover:bg-brand-secondary">
                    Lernkarten erstellen & Beenden
                </button>
                <button onClick={() => onFinish()} className="bg-brand-accent text-brand-bg font-bold py-3 px-6 rounded-lg hover:bg-brand-accent-hover">
                    Beenden
                </button>
            </div>
        </div>
    );
    
    const renderError = () => (
         <div className="text-center max-w-lg mx-auto">
            <h2 className="text-2xl font-bold text-red-400 mb-4">Ein Fehler ist aufgetreten</h2>
            <p className="text-brand-text-secondary mb-6">{error}</p>
            <button onClick={() => onFinish()} className="bg-brand-primary font-bold py-2 px-6 rounded-lg hover:bg-brand-secondary">
                Schließen
            </button>
        </div>
    );

    const renderContent = () => {
        switch(phase) {
            case 'loading': return renderLoading();
            case 'intro': return renderIntro();
            case 'chapter_intro': return renderChapterIntro();
            case 'question': return renderQuestion();
            case 'feedback': return renderFeedback();
            case 'summary': return renderSummary();
            case 'error': return renderError();
            default: return null;
        }
    };

    return (
        <div className="fixed inset-0 bg-brand-bg/90 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fade-in">
             <div className="w-full h-full max-w-5xl bg-brand-surface rounded-2xl shadow-2xl relative flex flex-col items-center justify-center p-8">
                 <button onClick={() => onFinish()} className="absolute top-4 right-4 p-2 rounded-full hover:bg-brand-primary z-10" aria-label="Abenteuer schließen">
                    <XMarkIcon className="w-6 h-6"/>
                </button>
                {renderContent()}
            </div>
        </div>
    );
};

export default LearningAdventure;

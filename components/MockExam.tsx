import React, { useState, useEffect, useMemo } from 'react';
import { generateMockExam, evaluateExamAndCategorizeErrors } from '../services/geminiService';
import { saveExamResult } from '../services/examService';
import type { MockExamQuestion, UserProfile, UserAnswer, ExamEvaluation, TestPerformanceLevel, LevelConfig } from '../types';
import { SparklesIcon, XMarkIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, CalendarDaysIcon, BrainCircuitIcon } from './icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useGamification } from '../hooks/useGamification';

interface MockExamProps {
    topic: string;
    profile: UserProfile;
    level: LevelConfig;
    onFinish: () => void;
    onGeneratePlanFromResults: (topics: string[]) => void;
    onGenerateFlashcardsFromResults: (topics: string[]) => void;
}

type ExamPhase = 'loading_questions' | 'in_progress' | 'evaluating' | 'results';

const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

const MockExam: React.FC<MockExamProps> = ({ topic, profile, level, onFinish, onGeneratePlanFromResults, onGenerateFlashcardsFromResults }) => {
    const { trackEvent } = useGamification();
    const [phase, setPhase] = useState<ExamPhase>('loading_questions');
    const [questions, setQuestions] = useState<MockExamQuestion[]>([]);
    const [userAnswers, setUserAnswers] = useState<UserAnswer[]>([]);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [evaluation, setEvaluation] = useState<ExamEvaluation | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [timeLeft, setTimeLeft] = useState(level.timeLimit || 0);
    const [actionTaken, setActionTaken] = useState<{ plan: boolean, cards: boolean }>({ plan: false, cards: false });

    useEffect(() => {
        const fetchQuestions = async () => {
            try {
                const data = await generateMockExam(topic, profile);
                if (data.questions && data.questions.length > 0) {
                    setQuestions(data.questions);
                    setUserAnswers(data.questions.map(q => ({ questionId: q.id, answer: '' })));
                    setPhase('in_progress');
                } else {
                    setError('Es konnten keine Fragen für dieses Thema generiert werden.');
                    setPhase('results'); // Skip to end phase to show error
                }
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.');
                setPhase('results');
            }
        };
        fetchQuestions();
    }, [topic, profile]);

    useEffect(() => {
        if (phase === 'in_progress' && level.timeLimit !== null) {
            const timer = setInterval(() => {
                setTimeLeft(prev => {
                    if (prev <= 1) {
                        clearInterval(timer);
                        handleSubmit();
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
            return () => clearInterval(timer);
        }
    }, [phase, level.timeLimit]);


    const handleAnswerChange = (answer: string) => {
        const newAnswers = [...userAnswers];
        newAnswers[currentQuestionIndex] = { ...newAnswers[currentQuestionIndex], answer };
        setUserAnswers(newAnswers);
    };

    const nextQuestion = () => {
        if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex(prev => prev + 1);
        }
    };

    const prevQuestion = () => {
        if (currentQuestionIndex > 0) {
            setCurrentQuestionIndex(prev => prev - 1);
        }
    };

    const handleSubmit = async () => {
        setPhase('evaluating');
        try {
            const result = await evaluateExamAndCategorizeErrors(topic, userAnswers, questions, profile);
            setEvaluation(result);
            trackEvent('test_simulation_completed');
            await saveExamResult(topic, result.overallScore, questions.length, result);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Fehler bei der Auswertung.');
        } finally {
            setPhase('results');
        }
    };

    const currentQuestion = questions[currentQuestionIndex];
    const currentAnswer = userAnswers[currentQuestionIndex]?.answer || '';

    const renderLoading = () => (
        <div className="text-center p-8">
            <SparklesIcon className="w-12 h-12 text-brand-accent mx-auto animate-pulse mb-4" />
            <h2 className="text-2xl font-bold">Probeklausur wird erstellt...</h2>
            <p className="text-brand-text-secondary mt-2">GENIUS stellt gerade die perfekten Fragen zum Thema "{topic}" für dich zusammen.</p>
        </div>
    );

    const renderInProgress = () => (
        <>
            <div className="flex justify-between items-center mb-4 p-8 pb-4">
                 <h2 className="text-2xl font-bold text-brand-text truncate pr-4">Test: {topic}</h2>
                 {level.timeLimit !== null && (
                    <div className="flex items-center gap-2 bg-brand-primary/50 text-brand-text-secondary font-mono px-3 py-1.5 rounded-lg text-lg">
                        <ClockIcon className="w-5 h-5"/>
                        <span>{formatTime(timeLeft)}</span>
                    </div>
                 )}
            </div>
            
            <div className="bg-brand-primary/30 p-8 rounded-lg mb-4 flex-grow">
                <p className="text-sm text-brand-text-secondary mb-2">Frage {currentQuestionIndex + 1} von {questions.length}</p>
                <p className="text-lg font-semibold text-brand-text mb-4">{currentQuestion.question}</p>
                
                {currentQuestion.type === 'multiple-choice' && (
                    <div className="space-y-3">
                        {currentQuestion.options?.map((option, index) => (
                            <button key={index} onClick={() => handleAnswerChange(option)} className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${currentAnswer === option ? 'bg-brand-accent/20 border-brand-accent' : 'bg-brand-surface border-brand-primary hover:border-brand-secondary'}`}>
                                {option}
                            </button>
                        ))}
                    </div>
                )}

                {currentQuestion.type === 'open-ended' && (
                    <textarea
                        value={currentAnswer}
                        onChange={(e) => handleAnswerChange(e.target.value)}
                        rows={5}
                        className="w-full bg-brand-bg border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"
                        placeholder="Deine Antwort..."
                    />
                )}
            </div>

            <div className="flex justify-between items-center p-8 pt-4">
                <button onClick={prevQuestion} disabled={currentQuestionIndex === 0} className="flex items-center gap-2 p-3 rounded-lg hover:bg-brand-primary disabled:opacity-50">
                    <ChevronLeftIcon className="w-5 h-5"/>
                    Zurück
                </button>
                {currentQuestionIndex === questions.length - 1 ? (
                    <button onClick={handleSubmit} className="bg-brand-accent text-brand-bg font-bold py-3 px-6 rounded-lg hover:bg-brand-accent-hover">
                        Test abgeben
                    </button>
                ) : (
                    <button onClick={nextQuestion} className="flex items-center gap-2 p-3 rounded-lg hover:bg-brand-primary">
                        Weiter
                        <ChevronRightIcon className="w-5 h-5"/>
                    </button>
                )}
            </div>
        </>
    );
    
    const renderEvaluating = () => (
         <div className="text-center p-8">
            <SparklesIcon className="w-12 h-12 text-brand-accent mx-auto animate-pulse mb-4" />
            <h2 className="text-2xl font-bold">Wird ausgewertet...</h2>
            <p className="text-brand-text-secondary mt-2">GENIUS korrigiert deine Antworten und erstellt dein persönliches Feedback.</p>
        </div>
    );

    const renderResults = () => {
         if (error) {
            return (
                <div className="text-center p-8">
                    <h2 className="text-2xl font-bold text-red-400 mb-4">Ein Fehler ist aufgetreten</h2>
                    <p className="text-brand-text-secondary mb-6">{error}</p>
                    <button onClick={onFinish} className="bg-brand-primary font-bold py-2 px-6 rounded-lg hover:bg-brand-secondary">
                        Schließen
                    </button>
                </div>
            );
        }

        if (!evaluation) return renderEvaluating(); // Should not happen if error is not set

        const scorePercentage = (evaluation.overallScore / questions.length) * 100;

        return (
            <div className="animate-fade-in p-8">
                <h2 className="text-3xl font-bold text-center mb-2">Auswertung für "{topic}"</h2>
                 <div className="text-center mb-6">
                    <p className="text-6xl font-bold text-brand-accent">{scorePercentage.toFixed(0)}%</p>
                    <p className="text-brand-text-secondary">({evaluation.overallScore} / {questions.length} richtig)</p>
                </div>
                
                <div className="bg-brand-primary/30 p-4 rounded-lg mb-6">
                    <h3 className="font-bold text-lg mb-2 text-brand-text">💡 Gesamt-Feedback von GENIUS</h3>
                     <div className="prose prose-sm prose-invert max-w-none">
<ReactMarkdown remarkPlugins={[remarkGfm]}>{evaluation.overallFeedback}</ReactMarkdown>
                    </div>
                </div>

                {evaluation.errorPatternAnalysis.length > 0 && (
                     <div className="bg-brand-primary/30 p-4 rounded-lg mb-6">
                        <h3 className="font-bold text-lg mb-3 text-brand-text">🔍 Deine Fehlermuster</h3>
                        <div className="space-y-2">
                        {evaluation.errorPatternAnalysis.map(pattern => (
                            <div key={pattern.errorType}>
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-sm font-semibold">{pattern.errorType}</span>
                                    <span className="text-sm font-bold">{pattern.percentage}%</span>
                                </div>
                                <div className="w-full bg-brand-primary rounded-full h-2">
                                    <div className="bg-brand-accent h-2 rounded-full" style={{ width: `${pattern.percentage}%` }}></div>
                                </div>
                                 <p className="text-xs text-brand-text-secondary mt-1">{pattern.tendency}</p>
                            </div>
                        ))}
                        </div>
                    </div>
                )}

                {evaluation.areasForImprovement.length > 0 && (
                     <div className="bg-brand-surface border border-brand-primary p-4 rounded-lg mb-8">
                        <h3 className="font-bold text-lg mb-3 text-brand-text">🎯 Nächste Schritte</h3>
                        <div className="flex flex-col sm:flex-row gap-4">
                            <button 
                                onClick={() => {
                                    onGeneratePlanFromResults(evaluation.areasForImprovement);
                                    setActionTaken(prev => ({ ...prev, plan: true }));
                                }}
                                disabled={actionTaken.plan}
                                className="flex-1 flex items-center justify-center gap-2 bg-brand-primary text-brand-text font-semibold p-3 rounded-lg hover:bg-brand-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                                <CalendarDaysIcon className="w-5 h-5"/>
                                {actionTaken.plan ? 'Lernplan erstellt!' : 'Lernplan für Schwächen erstellen'}
                            </button>
                            <button 
                                onClick={() => {
                                    onGenerateFlashcardsFromResults(evaluation.areasForImprovement);
                                    setActionTaken(prev => ({ ...prev, cards: true }));
                                }}
                                disabled={actionTaken.cards}
                                className="flex-1 flex items-center justify-center gap-2 bg-brand-primary text-brand-text font-semibold p-3 rounded-lg hover:bg-brand-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                                <BrainCircuitIcon className="w-5 h-5"/>
                                {actionTaken.cards ? 'Karten erstellt!' : 'Deep Dive Karten erstellen'}
                            </button>
                        </div>
                    </div>
                )}

                <div>
                    <h3 className="font-bold text-lg mb-4 text-brand-text">Detaillierte Auswertung</h3>
                    <div className="space-y-4">
                        {evaluation.detailedFeedbackPerQuestion.map(fb => (
                            <details key={fb.questionId} className={`p-4 rounded-lg border-l-4 ${fb.isCorrect ? 'border-green-400 bg-green-500/10' : 'border-red-400 bg-red-500/10'} group`}>
                                <summary className="font-semibold cursor-pointer list-none flex justify-between items-center">
                                    <span>{fb.question}</span>
                                    <span className={`text-xs font-bold ${fb.isCorrect ? 'text-green-300' : 'text-red-300'}`}>{fb.isCorrect ? 'RICHTIG' : 'FALSCH'}</span>
                                </summary>
                                <div className="mt-4 pt-4 border-t border-white/10">
                                    <p className="text-sm italic my-2 text-brand-text-secondary">Deine Antwort: "{fb.userAnswer || 'Keine Antwort'}"</p>
                                    {!fb.isCorrect && <p className="text-sm italic my-2 text-brand-text-secondary">Richtige Antwort: "{fb.correctAnswer}"</p>}
                                    <div className="bg-black/20 p-3 rounded-md mt-2">
                                        <p className="text-sm font-bold">🔍 Fehlertyp: {fb.errorType}</p>
                                        <p className="text-sm">{fb.analysis}</p>
                                        <p className="text-sm mt-2">💡 **Maßnahme:** {fb.recommendedAction}</p>
                                    </div>
                                </div>
                            </details>
                        ))}
                    </div>
                </div>

                <div className="text-center mt-8">
                     <button onClick={onFinish} className="bg-brand-primary font-bold py-3 px-8 rounded-lg hover:bg-brand-secondary">
                        Zurück zum Optimizer
                    </button>
                </div>
            </div>
        );
    };

    const renderPhase = () => {
        switch (phase) {
            case 'loading_questions': return renderLoading();
            case 'in_progress': return renderInProgress();
            case 'evaluating': return renderEvaluating();
            case 'results': return renderResults();
            default: return null;
        }
    };

    return (
        <div className="w-full h-full bg-brand-surface rounded-2xl shadow-2xl flex flex-col">
            <div className="overflow-y-auto flex-grow">
              {renderPhase()}
            </div>
        </div>
    );
};

export default MockExam;

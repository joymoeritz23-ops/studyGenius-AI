import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatMessage, LearningModule, DocumentContext, UserProfile } from '../types';
import { generateResponse, generateLearningModule } from '../services/geminiService';
import { PaperAirplaneIcon, SparklesIcon, PaperClipIcon, XMarkIcon, PhotoIcon } from './icons';
import { useGamification } from '../hooks/useGamification';

interface GeniusCoachProps {
  profile: UserProfile;
  activeTopic: string | null;
  onSessionEnd: () => void;
  activeDocument: DocumentContext | null;
  onSetDocumentContext: (doc: DocumentContext | null) => void;
}

type SessionState = 'idle' | 'generating' | 'intro' | 'chapter_content' | 'asking_question' | 'evaluating' | 'summary' | 'finished';

const GeniusCoach: React.FC<GeniusCoachProps> = ({ profile, activeTopic, onSessionEnd, activeDocument, onSetDocumentContext }) => {
  const { trackEvent } = useGamification();
  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: 'genius', text: `Schön, dass du da bist, ${profile.name}! Lade Lernmaterialien hoch, starte eine Lektion aus deinem Plan oder stelle mir eine beliebige Frage. Gemeinsam machen wir aus Herausforderungen Erfolgsgeschichten!` }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Guided learning session state
  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [learningModule, setLearningModule] = useState<LearningModule | null>(null);
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  useEffect(() => {
    if (activeTopic && sessionState === 'idle') {
      startLearningSession(activeTopic);
    }
  }, [activeTopic]);

  const addMessage = (sender: 'user' | 'genius', text: string, isError = false, contextUsed?: ChatMessage['contextUsed']) => {
    setMessages(prev => [...prev, { sender, text, isError, contextUsed }]);
  };

  const startLearningSession = async (topic: string) => {
    setSessionState('generating');
    setMessages([]); // Clear chat for new session
    addMessage('genius', `Großartig! Lass uns eine Lerneinheit zum Thema **"${topic}"** starten. Ich erstelle kurz die Inhalte für dich...`);
    setIsLoading(true);

    try {
      const module = await generateLearningModule(topic, profile);
      setLearningModule(module);
      addMessage('genius', module.introduction);
      setCurrentChapterIndex(0);
      setCurrentQuestionIndex(0);
      setSessionState('chapter_content');
    } catch (e) {
      const error = e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.';
      addMessage('genius', `Entschuldigung, ich konnte die Lektion nicht erstellen. Grund: ${error}`, true);
      setSessionState('idle');
      onSessionEnd();
    } finally {
      setIsLoading(false);
    }
  };
  
  // Effect to advance the learning session state
  useEffect(() => {
    if (!learningModule) return;
  
    const advanceSession = async () => {
      if (sessionState === 'chapter_content') {
        const chapter = learningModule.chapters[currentChapterIndex];
        addMessage('genius', `### Kapitel ${currentChapterIndex + 1}: ${chapter.title}\n\n${chapter.content}`);
        
        if (chapter.testQuestions.length > 0) {
          setCurrentQuestionIndex(0);
          setSessionState('asking_question');
        } else {
          // No questions, move to next chapter or summary
          const nextChapter = currentChapterIndex + 1;
          if (nextChapter < learningModule.chapters.length) {
            setCurrentChapterIndex(nextChapter);
            // State remains 'chapter_content' to trigger this effect again for the next chapter
          } else {
            setSessionState('summary');
          }
        }
      } else if (sessionState === 'asking_question') {
        const question = learningModule.chapters[currentChapterIndex].testQuestions[currentQuestionIndex];
        addMessage('genius', `**Wissens-Check:** ${question.question}`);
      } else if (sessionState === 'summary') {
        addMessage('genius', `### Zusammenfassung\n\n${learningModule.summary}`);
        addMessage('genius', 'Super gemacht! Lerneinheit abgeschlossen. Du kannst jetzt ein neues Thema aus deinem Plan auswählen oder mir eine andere Frage stellen.');
        trackEvent('guided_session_completed');
        setSessionState('finished');
      } else if (sessionState === 'finished') {
        // Reset state
        setLearningModule(null);
        setSessionState('idle');
        onSessionEnd();
      }
    };
  
    // Use a small timeout to allow UI to update before adding next message
    const timeoutId = setTimeout(advanceSession, 500);
    return () => clearTimeout(timeoutId);
  
  }, [sessionState, learningModule, currentChapterIndex, trackEvent, onSessionEnd]);

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userInput = input;
    addMessage('user', userInput);
    setInput('');
    setIsLoading(true);

    if (sessionState === 'asking_question' && learningModule) {
      setSessionState('evaluating');
      const question = learningModule.chapters[currentChapterIndex].testQuestions[currentQuestionIndex].question;
      const evalPrompt = `Evaluate the student's answer to the question.
Question: "${question}"
Student's Answer: "${userInput}"
Provide concise, helpful feedback and then state if the answer is correct, partially correct, or incorrect. Keep the feedback in German.`;

      const feedback = await generateResponse(evalPrompt, profile);
      addMessage('genius', feedback);

      const nextQuestion = currentQuestionIndex + 1;
      if (nextQuestion < learningModule.chapters[currentChapterIndex].testQuestions.length) {
        setCurrentQuestionIndex(nextQuestion);
        setSessionState('asking_question');
      } else {
        const nextChapter = currentChapterIndex + 1;
        if (nextChapter < learningModule.chapters.length) {
          setCurrentChapterIndex(nextChapter);
          setSessionState('chapter_content');
        } else {
          setSessionState('summary');
        }
      }
      setIsLoading(false);
      return;
    }
    
    // Default chat behavior
    try {
      const responseText = await generateResponse(userInput, profile, activeDocument);
      addMessage('genius', responseText, false, activeDocument ? { documentName: activeDocument.name } : undefined);
    } catch (error) {
      addMessage('genius', 'Entschuldigung, es ist ein Fehler aufgetreten. Bitte versuche es später noch einmal.', true);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  const isInputDisabled = isLoading || (sessionState !== 'idle' && sessionState !== 'asking_question');
  let placeholderText = 'Stelle eine Frage an GENIUS...';
  if (sessionState === 'asking_question') {
    placeholderText = 'Beantworte die Frage...';
  }

  const ContextIcon = activeDocument?.mimeType.startsWith('image/') ? PhotoIcon : PaperClipIcon;

  return (
    <div className="bg-brand-surface rounded-xl shadow-lg flex flex-col h-[calc(100vh-4rem)] max-h-[800px]">
      <div className="p-4 border-b border-brand-primary">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <SparklesIcon className="w-6 h-6 text-brand-accent" />
          KI-Lerncoach "GENIUS"
        </h2>
      </div>

      <div className="flex-1 p-4 overflow-y-auto">
        <div className="flex flex-col gap-4">
          {messages.map((msg, index) => (
            <div key={index} className={`flex items-end gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.sender === 'genius' && (
                 <div className="relative flex-shrink-0">
                    <div className="w-8 h-8 rounded-full bg-brand-accent flex items-center justify-center text-white font-bold text-sm">G</div>
                     {msg.contextUsed && (
                        <div className="absolute -bottom-1 -right-1 bg-brand-primary p-0.5 rounded-full ring-2 ring-brand-surface" title={`Antwort basierend auf: ${msg.contextUsed.documentName}`}>
                            <PaperClipIcon className="w-3 h-3 text-brand-text-secondary" />
                        </div>
                    )}
                </div>
              )}
              <div className={`max-w-md lg:max-w-lg px-4 py-2 rounded-xl ${msg.sender === 'user' ? 'bg-brand-accent text-white rounded-br-none' : (msg.isError ? 'bg-red-500/20 text-red-200 rounded-bl-none' : 'bg-brand-primary text-brand-text rounded-bl-none')}`}>
                 <div className="prose prose-sm prose-invert max-w-none">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.text}
                    </ReactMarkdown>
                  </div>
              </div>
            </div>
          ))}
          {isLoading && (
             <div className="flex items-end gap-2 justify-start">
               <div className="w-8 h-8 rounded-full bg-brand-accent flex items-center justify-center text-white font-bold text-sm flex-shrink-0">G</div>
               <div className="max-w-md lg:max-w-lg px-4 py-2 rounded-xl bg-brand-primary text-brand-text rounded-bl-none">
                 <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-brand-text-secondary rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                    <div className="w-2 h-2 bg-brand-text-secondary rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                    <div className="w-2 h-2 bg-brand-text-secondary rounded-full animate-pulse"></div>
                 </div>
               </div>
             </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="p-4 border-t border-brand-primary">
        {activeDocument && (
          <div className="flex items-center justify-between bg-brand-primary text-sm text-brand-text-secondary rounded-lg px-3 py-2 mb-3 animate-fade-in">
            <div className="flex items-center gap-2 truncate">
              <ContextIcon className="w-4 h-4 flex-shrink-0" />
              <span className="truncate" title={activeDocument.name}>Kontext: {activeDocument.name}</span>
            </div>
            <button onClick={() => onSetDocumentContext(null)} className="p-1 rounded-full hover:bg-brand-secondary" aria-label="Kontext entfernen">
              <XMarkIcon className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={placeholderText}
            className="flex-1 bg-brand-primary border border-brand-secondary rounded-full py-2 px-4 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"
            disabled={isInputDisabled}
          />
          <button
            onClick={handleSendMessage}
            disabled={isInputDisabled || !input.trim()}
            className="bg-brand-accent rounded-full p-2 text-white disabled:bg-brand-secondary disabled:cursor-not-allowed hover:bg-teal-400 transition-colors"
            aria-label="Nachricht senden"
          >
            <PaperAirplaneIcon className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GeniusCoach;
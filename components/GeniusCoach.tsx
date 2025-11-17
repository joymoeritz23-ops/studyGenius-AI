import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatMessage, LearningModule, DocumentContext, UserProfile } from '../types';
import { generateResponse, generateLearningModule, generateMasterclass, generateFlashcardsFromMasterclass } from '../services/geminiService';
import { saveFlashcards } from '../services/flashcardService';
import { PaperAirplaneIcon, SparklesIcon, PaperClipIcon, XMarkIcon, PhotoIcon, AcademicCapIcon, GeniusLogoIcon } from './icons';
import { useGamification } from '../hooks/useGamification';
import { useNotifications } from './Notifications';


interface GeniusCoachProps {
  profile: UserProfile;
  activeTopic: string | null;
  onSessionEnd: () => void;
  activeDocument: DocumentContext | null;
  onSetDocumentContext: (doc: DocumentContext | null) => void;
  actionablePrompt: string | null;
  onActionablePromptHandled: () => void;
  onStartExam: (topic: string) => void;
}

type SessionState = 'idle' | 'generating' | 'intro' | 'chapter_content' | 'asking_question' | 'evaluating' | 'summary' | 'finished';

const GeniusCoach: React.FC<GeniusCoachProps> = ({ profile, activeTopic, onSessionEnd, activeDocument, onSetDocumentContext, actionablePrompt, onActionablePromptHandled, onStartExam }) => {
  const { trackEvent } = useGamification();
  const { addNotification } = useNotifications();
  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: 'genius', text: `Schön, dass du da bist, ${profile.name}! Lade Lernmaterialien hoch, starte eine Lektion aus deinem Plan oder stelle mir eine beliebige Frage. Gemeinsam machen wir aus Herausforderungen Erfolgsgeschichten!` }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // State for post-masterclass actions
  const [lastMasterclass, setLastMasterclass] = useState<{ topic: string, content: string } | null>(null);
  const [isGeneratingCards, setIsGeneratingCards] = useState(false);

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
  }, [activeTopic, sessionState]);

  const addMessage = (sender: 'user' | 'genius', text: string, isError = false, contextUsed?: ChatMessage['contextUsed']) => {
    setMessages(prev => [...prev, { sender, text, isError, contextUsed }]);
  };
  
  const sendProgrammaticMessage = useCallback(async (messageText: string) => {
      if (!messageText.trim() || isLoading) return;
  
      addMessage('user', messageText);
      setIsLoading(true);
      setLastMasterclass(null);
      
      try {
          const responseText = await generateResponse(messageText, profile, activeDocument);
          addMessage('genius', responseText, false, activeDocument ? { documentName: activeDocument.name } : undefined);
      } catch (error) {
          addMessage('genius', 'Entschuldigung, es ist ein Fehler aufgetreten. Bitte versuche es später noch einmal.', true);
      } finally {
          setIsLoading(false);
      }
  }, [profile, activeDocument, isLoading]);
  
  useEffect(() => {
      if (actionablePrompt) {
          sendProgrammaticMessage(`Lass uns diese Idee vertiefen: "${actionablePrompt}"`);
          onActionablePromptHandled();
      }
  }, [actionablePrompt, onActionablePromptHandled, sendProgrammaticMessage]);


  const startLearningSession = async (topic: string) => {
    setSessionState('generating');
    setMessages([]); // Clear chat for new session
    setLastMasterclass(null);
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
    setInput('');
    
    // Command handling
    if (userInput.startsWith('/starte_klausur')) {
        const topic = userInput.replace('/starte_klausur', '').trim();
        if (topic) {
            addMessage('user', userInput);
            addMessage('genius', `Verstanden! Ich bereite eine Probeklausur zum Thema **"${topic}"** für dich vor. Moment...`);
            onStartExam(topic);
        } else {
            addMessage('genius', 'Um eine Klausur zu starten, gib bitte ein Thema an, z.B. `/starte_klausur Pyramiden im alten Ägypten`.');
        }
        return;
    }

    if (sessionState === 'asking_question' && learningModule) {
      addMessage('user', userInput);
      setIsLoading(true);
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
    sendProgrammaticMessage(userInput);
  };

  const handleRequestMasterclass = async () => {
    if (!input.trim() || isLoading) return;

    const userInput = input;
    addMessage('user', `Fordere eine KI-Masterclass zum Thema an: "${userInput}"`);
    setInput('');
    setIsLoading(true);
    setLastMasterclass(null);

    try {
      const responseText = await generateMasterclass(userInput, profile, activeDocument);
      addMessage('genius', responseText, false, activeDocument ? { documentName: activeDocument.name } : undefined);
      setLastMasterclass({ topic: userInput, content: responseText });
    } catch (error) {
      addMessage('genius', 'Entschuldigung, die Masterclass konnte nicht erstellt werden. Bitte versuche es später noch einmal.', true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateCardsFromMasterclass = async () => {
    if (!lastMasterclass || isGeneratingCards) return;

    setIsGeneratingCards(true);
    try {
      const { cards } = await generateFlashcardsFromMasterclass(lastMasterclass.content, lastMasterclass.topic, profile);
      if (cards && cards.length > 0) {
        const deckName = `Masterclass: ${lastMasterclass.topic}`;
        // FIX: The saveFlashcards function expects a third argument for Feynman data, which is null for standard cards.
        await saveFlashcards(deckName, cards, null);
        addNotification('Erfolg!', `Ein neues Lernkarten-Deck "${deckName}" wurde erstellt und gespeichert.`);
        trackEvent('flashcards_generated');
      } else {
        addNotification('Fehler', 'Es konnten keine Lernkarten aus dieser Lektion extrahiert werden.', 'level'); // using level for red color, not ideal
      }
    } catch (error) {
       addNotification('Fehler', error instanceof Error ? error.message : 'Unbekannter Fehler beim Erstellen der Karten.', 'level');
    } finally {
      setIsGeneratingCards(false);
      setLastMasterclass(null); // Action can only be done once
    }
  };

  const handleAttachmentClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    onSetDocumentContext(null);
    setIsLoading(true);

    try {
        const mimeType = file.type || 'application/octet-stream';

        if (mimeType.startsWith('image/')) {
            const base64Data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            onSetDocumentContext({ name: file.name, mimeType, content: `[Bildkontext: ${file.name}]`, base64Data });
        } else if (mimeType === 'application/pdf') {
            onSetDocumentContext({ name: file.name, mimeType, content: `[PDF Kontext: ${file.name}. Der Inhalt von PDFs kann derzeit nicht gelesen werden, aber GENIUS weiß, dass du es als Referenz verwendest.]` });
        } else { // Text files
            const content = await file.text();
            onSetDocumentContext({ name: file.name, mimeType, content });
        }
    } catch (e) {
        addMessage('genius', `Entschuldigung, ich konnte die angehängte Datei nicht lesen. Grund: ${e instanceof Error ? e.message : 'Unbekannter Fehler'}.`, true);
    } finally {
        setIsLoading(false);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }
  };
  
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  const isInputDisabled = isLoading || (sessionState !== 'idle' && sessionState !== 'asking_question');
  let placeholderText = 'Schreibe eine Nachricht oder /starte_klausur [Thema]';
  if (sessionState === 'asking_question') {
    placeholderText = 'Beantworte die Frage...';
  }

  const ContextIcon = activeDocument?.mimeType.startsWith('image/') ? PhotoIcon : PaperClipIcon;

  return (
    <div className="bg-brand-surface rounded-xl shadow-lg flex flex-col h-[calc(100vh-4rem)] max-h-[800px]">
      <div className="p-4 border-b border-brand-primary flex items-center gap-3">
        <GeniusLogoIcon className="w-10 h-10 flex-shrink-0" />
        <div>
          <h2 className="text-xl font-bold">
            GENIUS
          </h2>
          <p className="text-sm text-brand-text-secondary">Guided Education Navigator</p>
        </div>
      </div>

      <div className="flex-1 p-4 overflow-y-auto">
        <div className="flex flex-col gap-4">
          {messages.map((msg, index) => (
            <div key={index}>
              <div className={`flex items-start gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.sender === 'genius' && (
                   <div className="relative flex-shrink-0">
                      <GeniusLogoIcon className="w-8 h-8"/>
                       {msg.contextUsed && (
                          <div className="absolute -bottom-1 -right-1 bg-brand-primary p-0.5 rounded-full ring-2 ring-brand-surface" title={`Antwort basierend auf: ${msg.contextUsed.documentName}`}>
                              <PaperClipIcon className="w-3 h-3 text-brand-text-secondary" />
                          </div>
                      )}
                  </div>
                )}
                <div className={`max-w-md lg:max-w-lg px-4 py-2 rounded-xl ${msg.sender === 'user' ? 'bg-brand-primary text-brand-text rounded-br-none' : (msg.isError ? 'bg-red-500/20 text-red-200 rounded-bl-none' : 'bg-brand-bg text-brand-text rounded-bl-none')}`}>
                   <div className="prose prose-sm prose-invert max-w-none prose-p:my-2 prose-headings:my-2">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.text}
                      </ReactMarkdown>
                    </div>
                </div>
              </div>
              {/* After-message action button for Masterclass */}
              {lastMasterclass && msg.sender === 'genius' && msg.text === lastMasterclass.content && (
                <div className="flex justify-start mt-2">
                    <div className="w-8 flex-shrink-0 mr-3"></div>
                    <button 
                      onClick={handleGenerateCardsFromMasterclass}
                      disabled={isGeneratingCards}
                      className="bg-brand-secondary/20 text-brand-text-secondary text-xs font-semibold py-1.5 px-3 rounded-full hover:bg-brand-secondary/40 hover:text-brand-text transition-colors disabled:opacity-50 disabled:cursor-wait flex items-center gap-1.5"
                    >
                      <SparklesIcon className="w-4 h-4"/>
                      {isGeneratingCards ? 'Erstelle...' : 'Lernkarten aus dieser Lektion erstellen'}
                    </button>
                </div>
              )}
            </div>
          ))}
          {isLoading && (
             <div className="flex items-start gap-3 justify-start">
               <GeniusLogoIcon className="w-8 h-8 flex-shrink-0"/>
               <div className="max-w-md lg:max-w-lg px-4 py-3 rounded-xl bg-brand-bg text-brand-text rounded-bl-none">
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
          <div className="flex items-center justify-between bg-brand-primary/50 text-sm text-brand-text-secondary rounded-lg px-3 py-2 mb-3 animate-fade-in">
            <div className="flex items-center gap-2 truncate">
              <ContextIcon className="w-4 h-4 flex-shrink-0" />
              <span className="truncate" title={activeDocument.name}>Kontext: {activeDocument.name}</span>
            </div>
            <button onClick={() => onSetDocumentContext(null)} className="p-1 rounded-full hover:bg-brand-secondary/20" aria-label="Kontext entfernen">
              <XMarkIcon className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
           <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
              accept=".txt,.md,.pdf,.png,.jpg,.jpeg"
            />
            <button
              onClick={handleAttachmentClick}
              className="p-2.5 rounded-lg text-brand-text-secondary hover:bg-brand-primary transition-colors"
              aria-label="Datei anhängen"
              disabled={isLoading}
            >
              <PaperClipIcon className="w-5 h-5" />
            </button>
           <div className="relative flex-grow">
              <input
                id="genius-chat-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={placeholderText}
                className="w-full bg-brand-bg border border-brand-primary rounded-lg py-2 px-4 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"
                disabled={isInputDisabled}
              />
           </div>
          <button
            onClick={handleRequestMasterclass}
            disabled={isInputDisabled || !input.trim()}
            className="p-2.5 rounded-lg text-brand-text-secondary hover:bg-brand-primary transition-colors disabled:opacity-50"
            aria-label="KI-Masterclass anfordern"
            title="KI-Masterclass anfordern"
          >
            <AcademicCapIcon className="w-5 h-5" />
          </button>
          <button
            onClick={handleSendMessage}
            disabled={isInputDisabled || !input.trim()}
            className="bg-brand-primary rounded-lg p-2.5 text-white disabled:bg-brand-secondary/20 disabled:text-brand-secondary disabled:cursor-not-allowed hover:bg-brand-secondary transition-colors"
            aria-label="Nachricht senden"
          >
            <PaperAirplaneIcon className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GeniusCoach;

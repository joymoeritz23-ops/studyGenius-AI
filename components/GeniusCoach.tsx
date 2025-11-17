import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage, LearningModule } from '../types';
import { generateResponse, generateLearningModule } from '../services/geminiService';
import { PaperAirplaneIcon, SparklesIcon, PaperClipIcon } from './icons';

interface GeniusCoachProps {
  activeTopic: string | null;
  onSessionEnd: () => void;
}

type SessionState = 'idle' | 'generating' | 'intro' | 'chapter_content' | 'asking_question' | 'evaluating' | 'summary' | 'finished';

const GeniusCoach: React.FC<GeniusCoachProps> = ({ activeTopic, onSessionEnd }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: 'genius', text: 'Hallo Alex! Ich bin GENIUS, dein persönlicher Lern-Coach. Wie kann ich dir heute helfen, deine Ziele zu erreichen?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [documentContent, setDocumentContent] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const addMessage = (sender: 'user' | 'genius', text: string, isError = false) => {
    setMessages(prev => [...prev, { sender, text, isError }]);
  };

  const startLearningSession = async (topic: string) => {
    setSessionState('generating');
    setMessages([]); // Clear chat for new session
    addMessage('genius', `Großartig! Lass uns eine Lerneinheit zum Thema **"${topic}"** starten. Ich erstelle kurz die Inhalte für dich...`);
    setIsLoading(true);

    try {
      const module = await generateLearningModule(topic);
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
  
  }, [sessionState, learningModule, currentChapterIndex]);
  
  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        setDocumentContent(text);
        setDocumentName(file.name);
        addMessage('genius', `Ich habe das Dokument "${file.name}" geladen. Stelle mir nun Fragen dazu!`);
      };
      reader.onerror = () => {
        addMessage('genius', `Fehler beim Lesen der Datei "${file.name}".`, true);
      };
      reader.readAsText(file);
    }
     // Reset file input value to allow re-uploading the same file
     if(fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const clearDocument = () => {
    setDocumentContent(null);
    setDocumentName(null);
    addMessage('genius', 'Dokumenten-Kontext wurde entfernt.');
  };

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;

    addMessage('user', input);
    const userInput = input;
    setInput('');
    setIsLoading(true);

    if (sessionState === 'asking_question' && learningModule) {
      setSessionState('evaluating');
      const question = learningModule.chapters[currentChapterIndex].testQuestions[currentQuestionIndex].question;
      const evalPrompt = `Evaluate the student's answer to the question.
Question: "${question}"
Student's Answer: "${userInput}"
Provide concise, helpful feedback and then state if the answer is correct, partially correct, or incorrect. Keep the feedback in German.`;

      const feedback = await generateResponse(evalPrompt);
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
      const responseText = await generateResponse(userInput, documentContent ?? undefined);
      addMessage('genius', responseText);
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
  const placeholderText = sessionState === 'asking_question' ? 'Beantworte die Frage...' : 'Stelle eine Frage an GENIUS...';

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
              {msg.sender === 'genius' && <div className="w-8 h-8 rounded-full bg-brand-accent flex items-center justify-center text-white font-bold text-sm flex-shrink-0">G</div>}
              <div className={`max-w-md lg:max-w-lg px-4 py-2 rounded-xl ${msg.sender === 'user' ? 'bg-brand-accent text-white rounded-br-none' : (msg.isError ? 'bg-red-500/20 text-red-200 rounded-bl-none' : 'bg-brand-primary text-brand-text rounded-bl-none')}`}>
                 <div className="prose prose-sm prose-invert" dangerouslySetInnerHTML={{ __html: msg.text.replace(/\n/g, '<br />') }} />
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
        {documentName && (
          <div className="flex items-center justify-between bg-brand-primary text-xs rounded-full py-1 px-3 mb-2 text-brand-text-secondary">
            <span>Kontext: <strong>{documentName}</strong></span>
            <button onClick={clearDocument} className="font-bold text-lg leading-none hover:text-white">&times;</button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".txt,.md" style={{ display: 'none' }} />
          <button
              onClick={handleFileSelect}
              disabled={isLoading}
              className="bg-brand-primary rounded-full p-2 text-brand-text-secondary disabled:opacity-50 hover:bg-brand-secondary transition-colors"
              aria-label="Dokument anhängen"
          >
              <PaperClipIcon className="w-6 h-6" />
          </button>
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
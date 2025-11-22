
import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatMessage, LearningQuest, DocumentContext, UserProfile, FollowUpSuggestion, QuestQuestion } from '../types';
import { generateResponse, generateLearningQuestChain, generateMasterclass, generateFlashcardsFromMasterclass, generateFollowUpSuggestions, generateNextLessonChunk, generateVerificationQuestion, evaluateVerificationAnswer, generateMnemonics, generateMockExam, categorizeKnowledge } from '../services/geminiService';
import { saveFlashcards } from '../services/flashcardService';
import { saveKnowledgeBlock } from '../services/knowledgeService';
import { PaperAirplaneIcon, SparklesIcon, PaperClipIcon, XMarkIcon, PhotoIcon, AcademicCapIcon, GeniusLogoIcon, ThumbUpIcon, ThumbDownIcon, LightBulbIcon, BeakerIcon, PuzzleIcon, DocumentCheckIcon, BookmarkIcon, LibraryIcon } from './icons';
import { useGamification } from '../hooks/useGamification';
import { useNotifications } from './Notifications';
import KnowledgeBase from './KnowledgeBase';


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

const GeniusCoach: React.FC<GeniusCoachProps> = ({ profile, activeTopic, onSessionEnd, activeDocument, onSetDocumentContext, actionablePrompt, onActionablePromptHandled, onStartExam }) => {
  const { trackEvent } = useGamification();
  const { addNotification } = useNotifications();
  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: 'genius', text: `Schön, dass du da bist, ${profile.name}! Lade Lernmaterialien hoch, starte eine Lektion aus deinem Plan oder stelle mir eine beliebige Frage. Gemeinsam machen wir aus Herausforderungen Erfolgsgeschichten!`, followUpSuggestions: [] }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isExpertMode, setIsExpertMode] = useState(false);
  const [showKnowledgeBase, setShowKnowledgeBase] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [lastMasterclass, setLastMasterclass] = useState<{ topic: string, content: string } | null>(null);
  const [isGeneratingCards, setIsGeneratingCards] = useState(false);
  const [isAwaitingFeedback, setIsAwaitingFeedback] = useState(false);
  const [activeLearningSession, setActiveLearningSession] = useState<{ topic: string, history: string } | null>(null);
  const [activeQuest, setActiveQuest] = useState<LearningQuest | null>(null);
  const [questChapterIndex, setQuestChapterIndex] = useState(0);
  const [questQuestionIndex, setQuestQuestionIndex] = useState(0);
  const [isAwaitingQuestAnswer, setIsAwaitingQuestAnswer] = useState(false);
  const [lastReward, setLastReward] = useState<{xp: number, combo: number} | null>(null);
  const rewardTimeoutRef = useRef<number | null>(null);
  const [isSavingKnowledge, setIsSavingKnowledge] = useState(false); // UI feedback for saving

  // --- NEW: State for verification questions ---
  const [consecutiveUnderstoodClicks, setConsecutiveUnderstoodClicks] = useState(0);
  const [isAwaitingVerificationAnswer, setIsAwaitingVerificationAnswer] = useState(false);
  const [currentVerification, setCurrentVerification] = useState<{ question: string; correctAnswer: string; lastChunk: string; } | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages, lastReward]);
  
  const addMessage = (sender: 'user' | 'genius', text: string, isError = false, contextUsed?: ChatMessage['contextUsed'], followUpSuggestions?: FollowUpSuggestion[]) => {
    setMessages(prev => [...prev, { sender, text, isError, contextUsed, followUpSuggestions }]);
  };
  
  const resetQuestState = () => {
      setActiveQuest(null);
      setQuestChapterIndex(0);
      setQuestQuestionIndex(0);
      setIsAwaitingQuestAnswer(false);
      onSessionEnd();
  };

  const resetFeedbackState = () => {
    setIsAwaitingFeedback(false);
    setMessages(prev => prev.map(msg => ({ ...msg, followUpSuggestions: [] })));
  };
  
  const sendProgrammaticMessage = useCallback(async (messageText: string, isFollowUp = false) => {
      if (!messageText.trim() || isLoading) return;
  
      addMessage('user', messageText);
      setIsLoading(true);
      setLastMasterclass(null);
      resetFeedbackState();
      setConsecutiveUnderstoodClicks(0); // Reset counter on any new message
      
      try {
          const responseText = await generateResponse(messageText, profile, activeDocument, isExpertMode);
          
          if (!isFollowUp) {
            setActiveLearningSession({ topic: messageText, history: `${messageText}\n\n${responseText}` });
          } else if (activeLearningSession) {
             setActiveLearningSession(prev => prev ? ({ ...prev, history: `${prev.history}\n\n${messageText}\n\n${responseText}` }) : null);
          }
          
          const { suggestions } = await generateFollowUpSuggestions(responseText, profile);
          addMessage('genius', responseText, false, activeDocument ? { documentName: activeDocument.name } : undefined, suggestions);
          setIsAwaitingFeedback(true);
      } catch (error) {
          addMessage('genius', 'Entschuldigung, es ist ein Fehler aufgetreten. Bitte versuche es später noch einmal.', true);
          setActiveLearningSession(null);
      } finally {
          setIsLoading(false);
      }
  }, [profile, activeDocument, isLoading, activeLearningSession, isExpertMode]);
  
  useEffect(() => {
      if (actionablePrompt) {
          sendProgrammaticMessage(actionablePrompt);
          onActionablePromptHandled();
      }
  }, [actionablePrompt, onActionablePromptHandled, sendProgrammaticMessage]);

  const askNextQuestQuestion = useCallback(() => {
    if (!activeQuest) return;

    const chapter = activeQuest.chapters[questChapterIndex];
    if (questQuestionIndex < chapter.questions.length) {
        // Ask next question in current chapter
        const question = chapter.questions[questQuestionIndex];
        addMessage('genius', `**Frage ${questQuestionIndex + 1}:** ${question.questionText}`);
        setIsAwaitingQuestAnswer(true);
    } else {
        // Move to next chapter or finish
        const nextChapterIndex = questChapterIndex + 1;
        if (nextChapterIndex < activeQuest.chapters.length) {
            setQuestChapterIndex(nextChapterIndex);
            setQuestQuestionIndex(0);
            const nextChapter = activeQuest.chapters[nextChapterIndex];
            addMessage('genius', `Super, nächstes Kapitel: **${nextChapter.title}**\n\n${nextChapter.intro}`);
            // Give user a moment before the next question
            setTimeout(() => askNextQuestQuestion(), 1000);
        } else {
            // Quest finished
            trackEvent('quest_completed');
            addMessage('genius', `### Abenteuer abgeschlossen!\n\n${activeQuest.summary}`);
            resetQuestState();
        }
    }
  }, [activeQuest, questChapterIndex, questQuestionIndex, trackEvent]);

  const startQuest = useCallback(async (topic: string) => {
    setIsLoading(true);
    setMessages([]);
    resetQuestState();
    resetFeedbackState();
    setActiveLearningSession(null);
    addMessage('genius', `Spannend! Ich entwerfe ein interaktives Lern-Abenteuer zum Thema **"${topic}"** für dich. Das dauert einen kleinen Moment...`);
    
    try {
        const quest = await generateLearningQuestChain(topic, profile);
        setActiveQuest(quest);
        setQuestChapterIndex(0);
        setQuestQuestionIndex(0);
        addMessage('genius', quest.introduction);
        // Give user a moment to read before first question
        setTimeout(() => askNextQuestQuestion(), 1000);
    } catch (e) {
        const error = e instanceof Error ? e.message : 'Unbekannter Fehler';
        addMessage('genius', `Oh, da ist etwas schiefgelaufen. Ich konnte das Lern-Abenteuer nicht erstellen. Grund: ${error}`, true);
        resetQuestState();
    } finally {
        setIsLoading(false);
    }
  }, [profile, askNextQuestQuestion]);

  useEffect(() => {
    if (activeTopic && !activeQuest) {
      startQuest(activeTopic);
    }
  }, [activeTopic, activeQuest, startQuest]);

  const handleQuestAnswer = async (userAnswer: string) => {
    if (!activeQuest) return;

    setIsLoading(true);
    setIsAwaitingQuestAnswer(false);
    if(rewardTimeoutRef.current) clearTimeout(rewardTimeoutRef.current);
    setLastReward(null);

    const question = activeQuest.chapters[questChapterIndex].questions[questQuestionIndex];
    const evalPrompt = `Du bist ein fairer, aber genauer Prüfer. Beurteile die Antwort des Nutzers auf die folgende Frage. Die erwartete korrekte Antwort wird als Referenz gegeben.\n\nFrage: "${question.questionText}"\nErwartete Antwort: "${question.correctAnswer}"\nAntwort des Nutzers: "${userAnswer}"\n\nBeginne deine Antwort **ausschließlich** mit dem Wort "KORREKT:" oder "FALSCH:", gefolgt von einem kurzen, hilfreichen Feedback auf Deutsch. Das Feedback sollte erklären, warum die Antwort richtig ist oder was gefehlt hat.`;
    
    try {
        const feedback = await generateResponse(evalPrompt, profile);
        const isCorrect = feedback.trim().startsWith('KORREKT:');
        const feedbackText = feedback.replace(/^(KORREKT:|FALSCH:)\s*/, '');
        
        addMessage('genius', feedbackText);

        const eventType = isCorrect ? 'easy_question_correct' : 'question_incorrect';
        const { xpGained, comboMultiplier } = trackEvent(eventType);
        
        if (isCorrect) {
            setLastReward({ xp: xpGained, combo: comboMultiplier });
            if (rewardTimeoutRef.current) clearTimeout(rewardTimeoutRef.current);
            rewardTimeoutRef.current = window.setTimeout(() => setLastReward(null), 2500);
        }
        
        setQuestQuestionIndex(prev => prev + 1);
        setTimeout(() => askNextQuestQuestion(), isCorrect ? 2500 : 1000);

    } catch (e) {
        addMessage('genius', 'Entschuldigung, bei der Auswertung ist ein Fehler aufgetreten. Wir machen mit der nächsten Frage weiter.', true);
        setQuestQuestionIndex(prev => prev + 1);
        setTimeout(() => askNextQuestQuestion(), 1000);
    } finally {
        setIsLoading(false);
    }
  };

  const handleVerificationAnswer = async (userAnswer: string) => {
    if (!currentVerification) return;

    setIsLoading(true);
    setIsAwaitingVerificationAnswer(false);

    try {
      const { isCorrect, feedback } = await evaluateVerificationAnswer(currentVerification.question, currentVerification.correctAnswer, userAnswer, profile);
      addMessage('genius', feedback);

      if (isCorrect) {
        // Proceed with the next lesson chunk
        const nextChunk = await generateNextLessonChunk(activeLearningSession?.history || '', activeLearningSession?.topic || '', profile);
        const { suggestions } = await generateFollowUpSuggestions(nextChunk, profile);
        addMessage('genius', nextChunk, false, undefined, suggestions);
        setActiveLearningSession(prev => prev ? ({...prev, history: `${prev.history}\n\n(Überprüfung korrekt)\n\n${nextChunk}`}) : null);
        setIsAwaitingFeedback(true);
      } else {
        // Re-explain the last chunk
        const reExplanation = await generateResponse(`Das habe ich noch nicht verstanden. Kannst du diesen Teil bitte anders erklären: "${currentVerification.lastChunk}"`, profile, null, isExpertMode);
        const { suggestions } = await generateFollowUpSuggestions(reExplanation, profile);
        addMessage('genius', reExplanation, false, undefined, suggestions);
        setActiveLearningSession(prev => prev ? ({...prev, history: `${prev.history}\n\n(Überprüfung FALSCH, neue Erklärung)\n\n${reExplanation}`}) : null);
        setIsAwaitingFeedback(true);
      }
    } catch(e) {
      addMessage('genius', 'Entschuldigung, bei der Auswertung deiner Antwort ist ein Fehler aufgetreten. Lass uns trotzdem weitermachen.', true);
      // Failsafe: continue the lesson
      handleContinueLesson(activeLearningSession?.history || '');
    } finally {
      setCurrentVerification(null);
      setIsLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userInput = input;
    setInput('');
    addMessage('user', userInput);
    
    if (isAwaitingQuestAnswer) {
        handleQuestAnswer(userInput);
        return;
    }

    if (isAwaitingVerificationAnswer) {
        handleVerificationAnswer(userInput);
        return;
    }
    
    setActiveLearningSession(null);
    setConsecutiveUnderstoodClicks(0);

    // Command handling
    if (userInput.toLowerCase().startsWith('/lernen')) {
        const topic = userInput.replace(/\/lernen/i, '').trim();
        if (topic) {
            startQuest(topic);
        } else {
            addMessage('genius', 'Um eine Lektion zu starten, gib bitte ein Thema an, z.B. `/lernen Französische Revolution`.');
        }
        return;
    }

    if (userInput.toLowerCase().startsWith('/starte_klausur')) {
        const topic = userInput.replace(/\/starte_klausur/i, '').trim();
        if (topic) {
            addMessage('genius', `Verstanden! Ich bereite eine Probeklausur zum Thema **"${topic}"** für dich vor. Moment...`);
            onStartExam(topic);
        } else {
            addMessage('genius', 'Um eine Klausur zu starten, gib bitte ein Thema an, z.B. `/starte_klausur Pyramiden im alten Ägypten`.');
        }
        return;
    }

    // Default chat behavior
    sendProgrammaticMessage(userInput);
  };

  const handleSaveKnowledge = async (content: string) => {
      if (isSavingKnowledge) return;
      setIsSavingKnowledge(true);
      
      try {
          addNotification('Analysiere...', 'Die KI ordnet den Inhalt jetzt einem Thema zu.', 'level');
          
          // 1. Categorize content with AI
          const sourceDoc = activeDocument?.name;
          const { subject, topicArea, title } = await categorizeKnowledge(content, profile, sourceDoc);
          
          // 2. Save categorized block
          await saveKnowledgeBlock(title, content, sourceDoc, subject, topicArea);
          
          addNotification('Gespeichert!', `Unter: ${subject} > ${topicArea}`, 'achievement');
          trackEvent('knowledge_saved');
      } catch (e) {
          addNotification('Fehler', 'Konnte Wissensblock nicht speichern.', 'level');
      } finally {
          setIsSavingKnowledge(false);
      }
  };

  const handleRequestMasterclass = async () => {
    const userInput = input.trim() || (activeDocument ? activeDocument.name : null);
    if (!userInput || isLoading) return;

    addMessage('user', `Fordere eine KI-Masterclass an: "${userInput}"`);
    setInput('');
    setIsLoading(true);
    setLastMasterclass(null);
    resetFeedbackState();
    setActiveLearningSession(null);
    setConsecutiveUnderstoodClicks(0);

    try {
      const responseText = await generateMasterclass(userInput, profile, activeDocument);
      const { suggestions } = await generateFollowUpSuggestions(responseText, profile);
      addMessage('genius', responseText, false, activeDocument ? { documentName: activeDocument.name } : undefined, suggestions);
      setLastMasterclass({ topic: userInput, content: responseText });
      setIsAwaitingFeedback(true); // Activate feedback module
    } catch (error) {
      addMessage('genius', 'Entschuldigung, die Masterclass konnte nicht erstellt werden. Bitte versuche es später noch einmal.', true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestMnemonics = async () => {
      const requestTopic = input.trim() || (activeDocument ? activeDocument.name : null);
      if (!requestTopic || isLoading) {
          addMessage('genius', 'Bitte gib ein Thema ein oder lade ein Dokument hoch, um Eselsbrücken zu generieren.');
          return;
      }

      addMessage('user', `Gib mir Eselsbrücken für: ${requestTopic}`);
      setInput('');
      setIsLoading(true);
      setLastMasterclass(null);
      resetFeedbackState();
      setActiveLearningSession(null);

      try {
          const mnemonics = await generateMnemonics(requestTopic, profile, activeDocument);
          let responseText = `### 🧠 Eselsbrücken für "${requestTopic}"\n\nHier sind ein paar Merkhilfen, damit du das nicht vergisst:\n\n`;
          
          mnemonics.forEach(m => {
              responseText += `**${m.term}**\n`;
              responseText += `> *${m.mnemonic}* 🧩\n`;
              responseText += `(Erklärung: ${m.explanation})\n\n`;
          });

          addMessage('genius', responseText, false, activeDocument ? { documentName: activeDocument.name } : undefined);
      } catch (e) {
          addMessage('genius', 'Entschuldigung, ich konnte keine Eselsbrücken erstellen.', true);
      } finally {
          setIsLoading(false);
      }
  };
  
  const handleRequestDocumentQuiz = async () => {
      if (!activeDocument || isLoading) return;
      
      addMessage('user', `Erstelle ein Quiz basierend auf dem Dokument: ${activeDocument.name}`);
      setIsLoading(true);
      
      try {
           // We use generateMockExam but with the active document as context
           const { questions } = await generateMockExam(activeDocument.name, profile, activeDocument);
           // Instead of starting the full exam UI, we present them in chat or redirect.
           // For this Genius Coach, let's just say we start the exam via the callback
           onStartExam(activeDocument.name); 
           addMessage('genius', `Ich habe 5 Fragen aus dem Dokument extrahiert! Der Test-Modus startet jetzt...`, false);
      } catch (e) {
           addMessage('genius', 'Entschuldigung, ich konnte kein Quiz aus dem Dokument erstellen.', true);
      } finally {
          setIsLoading(false);
      }
  };

  const handleContinueLesson = async (currentHistory: string) => {
      setIsLoading(true);
      try {
          const nextChunk = await generateNextLessonChunk(currentHistory, activeLearningSession?.topic || '', profile);
          const { suggestions } = await generateFollowUpSuggestions(nextChunk, profile);
          addMessage('genius', nextChunk, false, undefined, suggestions);
          setActiveLearningSession(prev => prev ? ({...prev, history: `${prev.history}\n\n(Verstanden)\n\n${nextChunk}`}) : null);
          setIsAwaitingFeedback(true);
      } catch (e) {
          addMessage('genius', 'Entschuldigung, es ist ein Fehler aufgetreten. Womit möchtest du stattdessen weitermachen?', true);
          setActiveLearningSession(null);
      } finally {
          setIsLoading(false);
      }
  };

  const handleUnderstood = async () => {
    if (!activeLearningSession) {
      resetFeedbackState();
      addMessage('user', "(Ich habe den Inhalt verstanden)");
      addMessage('genius', "Super! Das freut mich zu hören. Womit möchtest du weitermachen?");
      return;
    }

    addMessage('user', "(Verstanden)");
    resetFeedbackState();
    const newClickCount = consecutiveUnderstoodClicks + 1;
    setConsecutiveUnderstoodClicks(newClickCount);

    if (newClickCount >= 2) {
      // Time for a spot check
      setConsecutiveUnderstoodClicks(0);
      setIsLoading(true);
      const lastMessage = messages.filter(m => m.sender === 'genius').pop()?.text || '';
      try {
        const verification = await generateVerificationQuestion(lastMessage, profile);
        setCurrentVerification({ ...verification, lastChunk: lastMessage });
        addMessage('genius', `Sehr gut! Um sicherzugehen, dass alles sitzt, eine kurze Frage dazu:\n\n**${verification.question}**`);
        setIsAwaitingVerificationAnswer(true);
      } catch (e) {
        addMessage('genius', 'Ups, bei der Erstellung der Kontrollfrage ist ein Fehler passiert. Machen wir einfach weiter.', true);
        handleContinueLesson(activeLearningSession.history);
      } finally {
        setIsLoading(false);
      }
    } else {
      // Continue without a question
      handleContinueLesson(activeLearningSession.history);
    }
  };

  const handleNotUnderstood = () => {
    resetFeedbackState();
    setConsecutiveUnderstoodClicks(0);
    sendProgrammaticMessage("Das habe ich noch nicht ganz verstanden. Kannst du es bitte anders erklären oder auf einen bestimmten Punkt genauer eingehen?", true);
  };

  const handleSuggestionClick = (prompt: string) => {
    resetFeedbackState();
    setConsecutiveUnderstoodClicks(0);
    sendProgrammaticMessage(prompt, true);
  };

  const handleGenerateCardsFromMasterclass = async () => {
    if (!lastMasterclass || isGeneratingCards) return;

    setIsGeneratingCards(true);
    try {
      const { cards } = await generateFlashcardsFromMasterclass(lastMasterclass.content, lastMasterclass.topic, profile);
      if (cards && cards.length > 0) {
        const deckName = `Masterclass: ${lastMasterclass.topic}`;
        await saveFlashcards(deckName, cards, null);
        addNotification('Erfolg!', `Ein neues Lernkarten-Deck "${deckName}" wurde erstellt und gespeichert.`);
        trackEvent('flashcards_generated');
      } else {
        addNotification('Fehler', 'Es konnten keine Lernkarten aus dieser Lektion extrahiert werden.', 'level');
      }
    } catch (error) {
       addNotification('Fehler', error instanceof Error ? error.message : 'Unbekannter Fehler beim Erstellen der Karten.', 'level');
    } finally {
      setIsGeneratingCards(false);
      setLastMasterclass(null); 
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
        const base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });

        const mimeType = file.type || 'application/octet-stream';
        onSetDocumentContext({
            name: file.name,
            mimeType,
            content: `[Inhalt der Datei ${file.name} wurde als Anhang gesendet.]`,
            base64Data,
        });
    } catch (e) {
        addMessage('genius', `Entschuldigung, ich konnte die angehängte Datei nicht verarbeiten. Grund: ${e instanceof Error ? e.message : 'Unbekannter Fehler'}.`, true);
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
  
  const lastGeniusMessageWithSuggestions = [...messages].reverse().find(m => m.sender === 'genius' && m.followUpSuggestions && m.followUpSuggestions.length > 0);

  const isInputDisabled = isLoading || isAwaitingFeedback;
  let placeholderText = 'Frage etwas oder starte eine Lektion mit /lernen [Thema]';
  if (isAwaitingQuestAnswer) {
    placeholderText = 'Beantworte die Frage des Coaches...';
  } else if (isAwaitingVerificationAnswer) {
    placeholderText = 'Beantworte die Kontrollfrage...';
  } else if (isAwaitingFeedback) {
    placeholderText = 'Bitte wähle eine der obigen Optionen...';
  }

  const ContextIcon = activeDocument?.mimeType.startsWith('image/') ? PhotoIcon : PaperClipIcon;

  const suggestionIcons: Record<FollowUpSuggestion['icon'], React.FC<{className?: string}>> = {
    simplify: LightBulbIcon,
    example: BeakerIcon,
    relation: SparklesIcon,
    pitfall: AcademicCapIcon,
  };

  return (
    <div className="bg-brand-surface rounded-xl shadow-lg flex flex-col h-[calc(100vh-4rem)] max-h-[800px] relative">
      {showKnowledgeBase && <KnowledgeBase profile={profile} onClose={() => setShowKnowledgeBase(false)} />}
      
      <div className="p-4 border-b border-brand-primary flex items-center gap-3">
        <GeniusLogoIcon className="w-10 h-10 flex-shrink-0" />
        <div className="flex-1">
          <h2 className="text-xl font-bold">
            GENIUS
          </h2>
          <p className="text-sm text-brand-text-secondary">Guided Education Navigator</p>
        </div>
        <button 
            onClick={() => setShowKnowledgeBase(true)} 
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-brand-primary hover:bg-brand-secondary text-brand-text transition-colors"
            title="Wissens-Datenbank öffnen"
        >
            <LibraryIcon className="w-5 h-5 text-brand-accent" />
            <span className="text-sm font-bold">Wissen</span>
        </button>
      </div>

      <div className="flex-1 p-4 overflow-y-auto">
        <div className="flex flex-col gap-4">
          {messages.map((msg, index) => (
            <div key={index}>
              <div className={`flex items-start gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.sender === 'genius' && (
                   <div className="relative flex-shrink-0 group">
                      <GeniusLogoIcon className="w-8 h-8"/>
                       {msg.contextUsed && (
                          <div className="absolute -bottom-1 -right-1 bg-brand-primary p-0.5 rounded-full ring-2 ring-brand-surface" title={`Antwort basierend auf: ${msg.contextUsed.documentName}`}>
                              <PaperClipIcon className="w-3 h-3 text-brand-text-secondary" />
                          </div>
                      )}
                  </div>
                )}
                <div className={`relative group max-w-md lg:max-w-lg px-4 py-2 rounded-xl ${msg.sender === 'user' ? 'bg-brand-primary text-brand-text rounded-br-none' : (msg.isError ? 'bg-red-500/20 text-red-200 rounded-bl-none' : 'bg-brand-bg text-brand-text rounded-bl-none')}`}>
                   <div className="prose prose-sm prose-invert max-w-none prose-p:my-2 prose-headings:my-2">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {msg.text}
                        </ReactMarkdown>
                    </div>
                    {/* Save Button */}
                    {msg.sender === 'genius' && !msg.isError && (
                        <button 
                            onClick={() => handleSaveKnowledge(msg.text)}
                            disabled={isSavingKnowledge}
                            className="absolute -right-8 top-1/2 transform -translate-y-1/2 opacity-100 p-2 hover:bg-brand-primary rounded-full text-brand-text-secondary hover:text-brand-accent disabled:cursor-wait transition-colors"
                            title="Als Wissensblock speichern"
                        >
                            <BookmarkIcon className={`w-5 h-5 ${isSavingKnowledge ? 'animate-pulse text-brand-accent' : ''}`} />
                        </button>
                    )}
                </div>
              </div>
              {lastMasterclass && msg.sender === 'genius' && msg.text === lastMasterclass.content && !isAwaitingFeedback && (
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
          {isLoading && !isAwaitingFeedback && (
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
           {lastReward && (
            <div className="flex justify-start animate-fade-in">
              <div className="w-8 flex-shrink-0 mr-3"></div>
              <div className="text-sm font-bold text-green-400">
                +{lastReward.xp} XP! {lastReward.combo > 1 && `🔥 Combo x${lastReward.combo}`}
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

       {isAwaitingFeedback && lastGeniusMessageWithSuggestions && !activeQuest && (
        <div className="p-4 border-t border-brand-primary animate-fade-in">
          <div className="bg-brand-primary/50 p-3 rounded-lg">
            <h4 className="text-sm font-bold text-center text-brand-text mb-3">🧠 Deepthink & Cyberboost</h4>
            <div className="flex justify-center gap-3 mb-3">
              <button onClick={handleUnderstood} className="flex-1 flex items-center justify-center gap-2 bg-green-500/20 text-green-300 font-semibold py-2 px-4 rounded-lg hover:bg-green-500/30 transition-colors">
                <ThumbUpIcon className="w-5 h-5" /> Verstanden
              </button>
              <button onClick={handleNotUnderstood} className="flex-1 flex items-center justify-center gap-2 bg-yellow-500/20 text-yellow-300 font-semibold py-2 px-4 rounded-lg hover:bg-yellow-500/30 transition-colors">
                <ThumbDownIcon className="w-5 h-5" /> Anders erklären
              </button>
            </div>
             <div className="border-t border-brand-secondary/50 pt-3">
              {lastGeniusMessageWithSuggestions.followUpSuggestions && lastGeniusMessageWithSuggestions.followUpSuggestions.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {lastGeniusMessageWithSuggestions.followUpSuggestions.map((s, i) => {
                    const Icon = suggestionIcons[s.icon] || SparklesIcon;
                    return (
                      <button key={i} onClick={() => handleSuggestionClick(s.prompt)} className="text-left text-sm flex items-start gap-2 p-2 rounded-lg hover:bg-brand-secondary/30 transition-colors">
                        <Icon className="w-4 h-4 text-brand-accent flex-shrink-0 mt-0.5" />
                        <span>{s.prompt}</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                 <div className="text-center text-xs text-brand-text-secondary">Generiere Vorschläge...</div>
              )}
             </div>
          </div>
        </div>
      )}

      <div className="p-4 border-t border-brand-primary">
        {activeDocument && (
          <div className="flex flex-col gap-2 mb-3 animate-fade-in">
              <div className="flex items-center justify-between bg-brand-primary/50 text-sm text-brand-text-secondary rounded-lg px-3 py-2">
                <div className="flex items-center gap-2 truncate">
                  <ContextIcon className="w-4 h-4 flex-shrink-0" />
                  <span className="truncate" title={activeDocument.name}>Kontext: {activeDocument.name}</span>
                </div>
                <button onClick={() => onSetDocumentContext(null)} className="p-1 rounded-full hover:bg-brand-secondary/20" aria-label="Kontext entfernen">
                  <XMarkIcon className="w-4 h-4" />
                </button>
              </div>
              
              {/* DOCUMENT ACTIONS TOOLBAR */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                  <button 
                    onClick={handleRequestMnemonics} 
                    disabled={isLoading}
                    className="flex items-center gap-1.5 bg-brand-accent/10 text-brand-accent border border-brand-accent/20 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-brand-accent/20 transition-colors whitespace-nowrap"
                  >
                      <PuzzleIcon className="w-3.5 h-3.5" />
                      Eselsbrücken
                  </button>
                  <button 
                    onClick={handleRequestDocumentQuiz} 
                    disabled={isLoading}
                    className="flex items-center gap-1.5 bg-purple-500/10 text-purple-400 border border-purple-500/20 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-purple-500/20 transition-colors whitespace-nowrap"
                  >
                      <DocumentCheckIcon className="w-3.5 h-3.5" />
                      Teste mich dazu
                  </button>
                  <button 
                    onClick={handleRequestMasterclass} 
                    disabled={isLoading}
                    className="flex items-center gap-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-500/20 transition-colors whitespace-nowrap"
                  >
                      <AcademicCapIcon className="w-3.5 h-3.5" />
                      Erkläre den Inhalt
                  </button>
              </div>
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
            
            <button
                onClick={() => setIsExpertMode(!isExpertMode)}
                className={`p-2.5 rounded-lg transition-all flex items-center gap-2 ${isExpertMode ? 'bg-brand-accent text-brand-bg font-bold' : 'text-brand-text-secondary hover:bg-brand-primary'}`}
                aria-label="Experten-Modus umschalten"
                title={isExpertMode ? "Experten-Modus AN" : "Experten-Modus AUS"}
            >
                <AcademicCapIcon className="w-5 h-5" />
                {isExpertMode && <span className="text-xs">EXPERT</span>}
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

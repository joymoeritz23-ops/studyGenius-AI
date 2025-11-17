
import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '../types';
import { generateResponse } from '../services/geminiService';
import { PaperAirplaneIcon, SparklesIcon } from './icons';

const GeniusCoach: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { sender: 'genius', text: 'Hallo Alex! Ich bin GENIUS, dein persönlicher Lern-Coach. Wie kann ich dir heute helfen, deine Ziele zu erreichen?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setFileName(e.target.files[0].name);
    }
  };

  const handleSendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = { sender: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      let fileContent: string | undefined;
      if (file) {
        fileContent = await file.text();
      }

      const responseText = await generateResponse(input, fileContent);
      const geniusMessage: ChatMessage = { sender: 'genius', text: responseText };
      setMessages(prev => [...prev, geniusMessage]);

    } catch (error) {
      const errorMessage: ChatMessage = {
        sender: 'genius',
        text: 'Entschuldigung, es ist ein Fehler aufgetreten. Bitte versuche es später noch einmal.',
        isError: true,
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      setFile(null);
      setFileName('');
      if(fileInputRef.current) fileInputRef.current.value = "";
    }
  };
  
  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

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
        {fileName && <div className="text-xs text-brand-text-secondary mb-2">Angehängt: {fileName}</div>}
        <div className="flex items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            id="file-upload"
          />
          <label htmlFor="file-upload" className="cursor-pointer p-2 rounded-full hover:bg-brand-primary transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-brand-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
          </label>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Stelle eine Frage an GENIUS..."
            className="flex-1 bg-brand-primary border border-brand-secondary rounded-full py-2 px-4 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"
            disabled={isLoading}
          />
          <button
            onClick={handleSendMessage}
            disabled={isLoading || !input.trim()}
            className="bg-brand-accent rounded-full p-2 text-white disabled:bg-brand-secondary disabled:cursor-not-allowed hover:bg-teal-400 transition-colors"
          >
            <PaperAirplaneIcon className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default GeniusCoach;

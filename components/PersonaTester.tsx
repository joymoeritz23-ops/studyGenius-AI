import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BeakerIcon } from './icons';
import { generateResponse } from '../services/geminiService';
import type { UserProfile } from '../types';

interface PersonaTesterProps {
    profile: UserProfile;
}

const PersonaTester: React.FC<PersonaTesterProps> = ({ profile }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [response, setResponse] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const testPrompts = [
        { label: "Frustration", prompt: "Das ist zu schwer, ich kann das nicht!" },
        { label: "Erfolg", prompt: "Ich hab eine 1 in der Klausur!" },
        { label: "Identität", prompt: "Wer bist du eigentlich?" },
        { label: "Humor", prompt: "Erzähl mir einen Witz." },
    ];

    const handleTest = async (prompt: string) => {
        setIsLoading(true);
        setResponse(null);
        setError(null);
        try {
            const res = await generateResponse(prompt, profile);
            setResponse(res);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Ein Fehler ist aufgetreten.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg animate-fade-in">
            <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                <BeakerIcon className="w-6 h-6 text-brand-accent" />
                Persona Live-Test
            </h3>
            <p className="text-sm text-brand-text-secondary mb-4">
                Klicke die Buttons, um vordefinierte Prompts an GENIUS zu senden und seine Persönlichkeits-Reaktionen zu testen.
            </p>
            <div className="grid grid-cols-2 gap-3 mb-4">
                {testPrompts.map(({ label, prompt }) => (
                    <button
                        key={label}
                        onClick={() => handleTest(prompt)}
                        disabled={isLoading}
                        className="bg-brand-primary text-white font-bold py-2 px-3 rounded-lg hover:bg-brand-secondary transition-colors text-sm disabled:bg-brand-secondary disabled:cursor-not-allowed"
                    >
                        {label}
                    </button>
                ))}
            </div>

            {(isLoading || response || error) && (
                 <div className="mt-4 pt-4 border-t border-brand-primary">
                    <h4 className="text-sm font-semibold text-brand-text-secondary mb-2">Antwort von GENIUS:</h4>
                    {isLoading && (
                        <div className="w-full space-y-2">
                           <div className="h-4 bg-brand-secondary/50 rounded w-full animate-pulse"></div>
                           <div className="h-4 bg-brand-secondary/50 rounded w-5/6 animate-pulse"></div>
                        </div>
                    )}
                    {error && <p className="text-red-400 text-sm">{error}</p>}
                    {response && (
                         <div className="prose prose-sm prose-invert max-w-none bg-brand-primary/50 p-3 rounded-md">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                {response}
                            </ReactMarkdown>
                        </div>
                    )}
                 </div>
            )}
        </div>
    );
};

export default PersonaTester;

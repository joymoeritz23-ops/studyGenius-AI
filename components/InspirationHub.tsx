import React, { useState, useRef } from 'react';
import { LightBulbIcon, SparklesIcon, ChatBubbleOvalLeftEllipsisIcon, RectangleStackIcon, StarIcon, PaperClipIcon, XMarkIcon, DocumentCheckIcon } from './icons';
import { generateInspirationPrompts } from '../services/geminiService';
import type { InspirationPrompt, DocumentContext } from '../types';

interface InspirationHubProps {
    onPromptAction: (prompt: string) => void;
    onFlashcardAction: (topic: string) => void;
    onStartExam: (topic: string) => void;
}

const InspirationHub: React.FC<InspirationHubProps> = ({ onPromptAction, onFlashcardAction, onStartExam }) => {
    const [ageRange, setAgeRange] = useState('14-16');
    const [subjects, setSubjects] = useState('Geschichte, Wissenschaft');
    const [style, setStyle] = useState('Projektbasiertes Lernen');
    const [prompts, setPrompts] = useState<InspirationPrompt[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [documentContext, setDocumentContext] = useState<DocumentContext | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleGenerate = async () => {
        if (isLoading) return;
        if (!documentContext && (!ageRange.trim() || !subjects.trim() || !style.trim())) return;
        
        setIsLoading(true);
        setError(null);
        setPrompts([]);

        try {
            const result = await generateInspirationPrompts(ageRange, subjects, style, documentContext);
            if (result && result.length > 0) {
                setPrompts(result);
            } else {
                setError('Die KI konnte keine Ideen für diese Kriterien generieren. Versuche, sie etwas breiter zu fassen.');
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleAttachmentClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setDocumentContext(null);
        setIsLoading(true);
        setError(null);

        try {
            const mimeType = file.type || 'application/octet-stream';

            if (mimeType.startsWith('image/')) {
                const base64Data = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
                setDocumentContext({ name: file.name, mimeType, content: `[Bildkontext: ${file.name}]`, base64Data });
            } else if (mimeType === 'application/pdf') {
                setDocumentContext({ name: file.name, mimeType, content: `[PDF Kontext: ${file.name}. Der Inhalt von PDFs kann derzeit nicht gelesen werden, aber GENIUS weiß, dass du es als Referenz verwendest.]` });
            } else { // Text files
                const content = await file.text();
                setDocumentContext({ name: file.name, mimeType, content });
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Die Datei konnte nicht gelesen werden.');
        } finally {
            setIsLoading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const isGenerateDisabled = isLoading || (!documentContext && (!ageRange.trim() || !subjects.trim() || !style.trim()));
    
    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <LightBulbIcon className="w-6 h-6 text-brand-accent"/>
                Inspirations-Hub
            </h3>

            {/* Premium Upload Section */}
            <div className="relative border border-dashed border-brand-primary rounded-lg p-4 mb-4">
                 <div className="absolute -top-2.5 left-3 bg-brand-surface px-2 flex items-center gap-1 text-xs font-semibold text-yellow-400">
                    <StarIcon className="w-4 h-4"/>
                    PREMIUM
                </div>
                {documentContext ? (
                    <div className="flex items-center justify-between bg-brand-primary/50 text-sm text-brand-text-secondary rounded-lg px-3 py-2 animate-fade-in">
                        <div className="flex items-center gap-2 truncate">
                            <PaperClipIcon className="w-4 h-4 flex-shrink-0" />
                            <span className="truncate" title={documentContext.name}>{documentContext.name}</span>
                        </div>
                        <button onClick={() => setDocumentContext(null)} className="p-1 rounded-full hover:bg-brand-secondary/20" aria-label="Kontext entfernen">
                            <XMarkIcon className="w-4 h-4" />
                        </button>
                    </div>
                ) : (
                    <div className="text-center">
                        <p className="text-sm text-brand-text-secondary mb-2">Ideen aus deinem Lernmaterial generieren?</p>
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            className="hidden"
                            accept=".txt,.md,.pdf,.png,.jpg,.jpeg"
                        />
                        <button 
                            onClick={handleAttachmentClick}
                            className="bg-brand-primary text-brand-text text-sm font-semibold py-1.5 px-4 rounded-lg hover:bg-brand-secondary transition-colors"
                        >
                            Datei hochladen
                        </button>
                    </div>
                )}
            </div>
            
            <div className={`space-y-3 mb-4 transition-opacity ${documentContext ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
                 <p className="text-sm text-center text-brand-text-secondary">Oder gib deine Kriterien manuell ein:</p>
                 <input
                    type="text"
                    value={ageRange}
                    onChange={(e) => setAgeRange(e.target.value)}
                    placeholder="Altersgruppe, z.B. 14-16"
                    className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                    disabled={isLoading || !!documentContext}
                />
                 <input
                    type="text"
                    value={subjects}
                    onChange={(e) => setSubjects(e.target.value)}
                    placeholder="Fächer, z.B. Mathe, Kunst"
                    className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                    disabled={isLoading || !!documentContext}
                />
                 <input
                    type="text"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    placeholder="Lernstil, z.B. Montessori"
                    className="w-full bg-brand-primary border border-brand-primary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                    disabled={isLoading || !!documentContext}
                />
            </div>
             <button onClick={handleGenerate} disabled={isGenerateDisabled} className="w-full bg-brand-accent text-brand-bg font-bold py-2 px-3 rounded-lg hover:bg-brand-accent-hover transition-colors text-sm disabled:bg-brand-secondary disabled:cursor-not-allowed flex items-center justify-center gap-2">
                <SparklesIcon className="w-5 h-5" />
                {isLoading ? 'Generiere...' : '13 Lern-Ideen generieren'}
            </button>
            {error && <p className="text-red-400 text-sm mt-2 text-center">{error}</p>}
            
            {isLoading && (
                <div className="mt-4 space-y-2">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="bg-brand-primary/50 p-3 rounded-lg animate-pulse">
                            <div className="h-4 bg-brand-secondary/50 rounded w-1/3 mb-2"></div>
                            <div className="h-3 bg-brand-secondary/50 rounded w-full"></div>
                        </div>
                    ))}
                </div>
            )}
            
            {prompts.length > 0 && (
                <div className="mt-4 space-y-3 max-h-80 overflow-y-auto pr-2 animate-fade-in">
                    {prompts.map((p) => (
                        <div key={p.id} className="bg-brand-primary/50 p-3 rounded-lg">
                            <p className="font-bold text-sm text-brand-text mb-1">
                                <span className="text-brand-accent">{p.subject}:</span> {p.prompt}
                            </p>
                            <p className="text-xs text-brand-text-secondary mb-2">{p.ageRange}</p>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {p.skills.map((skill, i) => (
                                    <span key={i} className="text-xs bg-brand-secondary/30 text-brand-text-secondary px-2 py-0.5 rounded-full">{skill}</span>
                                ))}
                                <div className="flex-grow"></div>
                                <div className="flex gap-1">
                                     <button onClick={() => onPromptAction(p.prompt)} title="Mit GENIUS vertiefen" className="p-1.5 rounded-md hover:bg-brand-secondary/50 transition-colors">
                                        <ChatBubbleOvalLeftEllipsisIcon className="w-4 h-4 text-brand-text-secondary" />
                                    </button>
                                     <button onClick={() => onFlashcardAction(p.prompt)} title="Lernkarten erstellen" className="p-1.5 rounded-md hover:bg-brand-secondary/50 transition-colors">
                                        <RectangleStackIcon className="w-4 h-4 text-brand-text-secondary" />
                                    </button>
                                    <button onClick={() => onStartExam(p.prompt)} title="Probeklausur starten" className="p-1.5 rounded-md hover:bg-brand-secondary/50 transition-colors">
                                        <DocumentCheckIcon className="w-4 h-4 text-brand-text-secondary" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default InspirationHub;
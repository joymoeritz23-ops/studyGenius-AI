
import React, { useState, useEffect, useMemo } from 'react';
import { getKnowledgeBlocks, deleteKnowledgeBlock } from '../services/knowledgeService';
import { generateFlashcardsFromContent } from '../services/geminiService';
import { saveFlashcards } from '../services/flashcardService';
import type { KnowledgeBlock, UserProfile } from '../types';
import { XMarkIcon, BookmarkIcon, TrashIcon, PaperClipIcon, FolderIcon, FolderOpenIcon, ChevronRightIcon, ChevronDownIcon, SparklesIcon, RectangleStackIcon, SwitchHorizontalIcon } from './icons';
import { useNotifications } from './Notifications';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface KnowledgeBaseProps {
    onClose: () => void;
    profile: UserProfile;
}

type ViewMode = 'SUBJECT' | 'DOCUMENT';

type GroupedBlocksSubject = {
    [subject: string]: {
        [topicArea: string]: KnowledgeBlock[];
    };
};

type GroupedBlocksDocument = {
    [docName: string]: KnowledgeBlock[];
};

const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ onClose, profile }) => {
    const { addNotification } = useNotifications();
    const [blocks, setBlocks] = useState<KnowledgeBlock[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<ViewMode>('SUBJECT');
    
    // UI State for Accordions
    const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
    const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
    const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({}); // New state for document groups
    const [selectedBlockId, setSelectedBlockId] = useState<number | null>(null);
    
    // Flashcard Generation State
    const [isGeneratingCards, setIsGeneratingCards] = useState(false);

    useEffect(() => {
        const fetchBlocks = async () => {
            try {
                const data = await getKnowledgeBlocks();
                setBlocks(data);
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Fehler beim Laden.');
            } finally {
                setIsLoading(false);
            }
        };
        fetchBlocks();
    }, []);

    const handleDelete = async (id: number, e: React.MouseEvent) => {
        e.stopPropagation();
        if (window.confirm('Möchtest du diesen Wissensblock wirklich löschen?')) {
            try {
                await deleteKnowledgeBlock(id);
                setBlocks(prev => prev.filter(b => b.id !== id));
                if (selectedBlockId === id) setSelectedBlockId(null);
            } catch (e) {
                setError('Konnte den Block nicht löschen.');
            }
        }
    };
    
    const handleGenerateFlashcards = async (block: KnowledgeBlock) => {
        if (isGeneratingCards) return;
        setIsGeneratingCards(true);
        
        try {
            addNotification('Generiere...', 'Erstelle smarte Karteikarten aus diesem Eintrag.', 'level');
            const result = await generateFlashcardsFromContent(block.content, profile);
            
            if (result.cards && result.cards.length > 0) {
                const deckName = `${block.subject}: ${block.topic}`;
                await saveFlashcards(deckName, result.cards, null);
                addNotification('Erfolg!', `Deck "${deckName}" wurde erstellt.`, 'achievement');
            }
        } catch (e) {
            addNotification('Fehler', 'Konnte keine Karten erstellen.', 'level');
        } finally {
            setIsGeneratingCards(false);
        }
    };

    const groupedBlocksSubject: GroupedBlocksSubject = useMemo(() => {
        const grouped: GroupedBlocksSubject = {};
        blocks.forEach(block => {
            const sub = block.subject || 'Allgemein';
            const area = block.topic_area || 'Notizen';
            
            if (!grouped[sub]) grouped[sub] = {};
            if (!grouped[sub][area]) grouped[sub][area] = [];
            
            grouped[sub][area].push(block);
        });
        return grouped;
    }, [blocks]);

    const groupedBlocksDocument: GroupedBlocksDocument = useMemo(() => {
        const grouped: GroupedBlocksDocument = {};
        blocks.forEach(block => {
            const doc = block.source_document || 'Kein Dokument';
            if (!grouped[doc]) grouped[doc] = [];
            grouped[doc].push(block);
        });
        return grouped;
    }, [blocks]);

    const toggleSubject = (subject: string) => {
        setExpandedSubjects(prev => ({ ...prev, [subject]: !prev[subject] }));
    };

    const toggleTopic = (topicKey: string) => {
        setExpandedTopics(prev => ({ ...prev, [topicKey]: !prev[topicKey] }));
    };

    const toggleDoc = (docName: string) => {
        setExpandedDocs(prev => ({ ...prev, [docName]: !prev[docName] }));
    };

    const renderSidebarContent = () => {
        if (isLoading) {
            return <div className="text-center p-4 text-brand-text-secondary">Lade...</div>;
        }
        if (blocks.length === 0) {
            return <div className="text-center p-8 text-brand-text-secondary text-sm">Noch keine Einträge.</div>;
        }

        if (viewMode === 'SUBJECT') {
            return Object.entries(groupedBlocksSubject).map(([subject, areas]) => (
                <div key={subject} className="mb-2">
                    <button 
                        onClick={() => toggleSubject(subject)} 
                        className="flex items-center gap-2 w-full text-left p-2 rounded hover:bg-brand-primary font-bold text-brand-text"
                    >
                        {expandedSubjects[subject] ? <FolderOpenIcon className="w-5 h-5 text-brand-accent" /> : <FolderIcon className="w-5 h-5 text-brand-accent" />}
                        {subject}
                    </button>
                    
                    {expandedSubjects[subject] && (
                        <div className="ml-4 mt-1 border-l border-brand-primary pl-2">
                            {Object.entries(areas).map(([area, areaBlocks]) => {
                                const topicKey = `${subject}-${area}`;
                                return (
                                    <div key={area} className="mb-1">
                                        <button 
                                            onClick={() => toggleTopic(topicKey)}
                                            className="flex items-center gap-2 w-full text-left p-1.5 rounded hover:bg-brand-primary text-sm font-semibold text-brand-text-secondary"
                                        >
                                            {expandedTopics[topicKey] ? <ChevronDownIcon className="w-4 h-4" /> : <ChevronRightIcon className="w-4 h-4" />}
                                            {area}
                                        </button>
                                        
                                        {expandedTopics[topicKey] && (
                                            <div className="ml-4 mt-1 space-y-1">
                                                {areaBlocks.map(block => (
                                                    <button
                                                        key={block.id}
                                                        onClick={() => setSelectedBlockId(block.id)}
                                                        className={`w-full text-left p-2 rounded text-sm truncate transition-colors ${selectedBlockId === block.id ? 'bg-brand-accent text-brand-bg font-bold' : 'text-brand-text hover:bg-brand-primary'}`}
                                                    >
                                                        {block.topic}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            ));
        } else {
            // DOCUMENT VIEW
            return Object.entries(groupedBlocksDocument).map(([docName, docBlocks]) => (
                <div key={docName} className="mb-2">
                     <button 
                        onClick={() => toggleDoc(docName)} 
                        className="flex items-center gap-2 w-full text-left p-2 rounded hover:bg-brand-primary font-bold text-brand-text"
                    >
                         <PaperClipIcon className="w-4 h-4 text-brand-secondary" />
                         <span className="truncate">{docName}</span>
                    </button>
                     {expandedDocs[docName] && (
                        <div className="ml-4 mt-1 border-l border-brand-primary pl-2 space-y-1">
                             {docBlocks.map(block => (
                                <button
                                    key={block.id}
                                    onClick={() => setSelectedBlockId(block.id)}
                                    className={`w-full text-left p-2 rounded text-sm truncate transition-colors ${selectedBlockId === block.id ? 'bg-brand-accent text-brand-bg font-bold' : 'text-brand-text hover:bg-brand-primary'}`}
                                >
                                    {block.topic}
                                </button>
                            ))}
                        </div>
                     )}
                </div>
            ));
        }
    };

    return (
        <div className="fixed inset-0 bg-brand-bg/90 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-5xl bg-brand-surface rounded-2xl shadow-2xl flex flex-col h-[85vh] overflow-hidden">
                <div className="p-4 border-b border-brand-primary flex items-center justify-between bg-brand-surface">
                    <div className="flex items-center gap-3">
                         <BookmarkIcon className="w-8 h-8 text-brand-accent" />
                         <div>
                            <h2 className="text-xl font-bold text-brand-text">Meine Wissens-Datenbank</h2>
                            <p className="text-xs text-brand-text-secondary">Dein automatisches Second Brain</p>
                         </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-brand-primary">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 flex overflow-hidden">
                    {/* SIDEBAR: FOLDER STRUCTURE */}
                    <div className="w-1/3 border-r border-brand-primary overflow-y-auto p-4 bg-brand-bg/30 flex flex-col">
                        {/* View Switcher */}
                        <div className="flex bg-brand-primary p-1 rounded-lg mb-4">
                            <button 
                                onClick={() => setViewMode('SUBJECT')}
                                className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-colors ${viewMode === 'SUBJECT' ? 'bg-brand-surface text-brand-text shadow' : 'text-brand-text-secondary hover:text-brand-text'}`}
                            >
                                Nach Fach
                            </button>
                            <button 
                                onClick={() => setViewMode('DOCUMENT')}
                                className={`flex-1 text-xs font-bold py-1.5 rounded-md transition-colors ${viewMode === 'DOCUMENT' ? 'bg-brand-surface text-brand-text shadow' : 'text-brand-text-secondary hover:text-brand-text'}`}
                            >
                                Nach Datei
                            </button>
                        </div>

                        {renderSidebarContent()}
                    </div>

                    {/* MAIN CONTENT: SELECTED BLOCK DETAIL */}
                    <div className="flex-1 overflow-y-auto p-6 bg-brand-surface">
                        {selectedBlockId ? (
                            (() => {
                                const block = blocks.find(b => b.id === selectedBlockId);
                                if (!block) return <div>Eintrag nicht gefunden.</div>;
                                return (
                                    <div className="animate-fade-in">
                                        <div className="flex justify-between items-start mb-4 border-b border-brand-primary pb-4">
                                            <div>
                                                <div className="flex items-center gap-2 text-xs text-brand-text-secondary mb-1">
                                                    <span className="bg-brand-primary px-2 py-0.5 rounded">{block.subject}</span>
                                                    <ChevronRightIcon className="w-3 h-3" />
                                                    <span className="bg-brand-primary px-2 py-0.5 rounded">{block.topic_area}</span>
                                                </div>
                                                <h1 className="text-2xl font-bold text-brand-text">{block.topic}</h1>
                                                <div className="flex items-center gap-3 mt-2">
                                                     <span className="text-xs text-brand-text-secondary">{new Date(block.created_at).toLocaleDateString()}</span>
                                                     {block.source_document && (
                                                        <span className="flex items-center gap-1 text-xs text-brand-accent border border-brand-accent/30 px-2 py-0.5 rounded bg-brand-accent/10">
                                                            <PaperClipIcon className="w-3 h-3" /> {block.source_document}
                                                        </span>
                                                     )}
                                                </div>
                                            </div>
                                            <div className="flex gap-2">
                                                <button 
                                                    onClick={() => handleGenerateFlashcards(block)}
                                                    disabled={isGeneratingCards}
                                                    className="flex items-center gap-2 bg-brand-primary hover:bg-brand-secondary text-brand-text px-3 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50"
                                                    title="KI-Karteikarten erstellen"
                                                >
                                                    <RectangleStackIcon className={`w-4 h-4 ${isGeneratingCards ? 'animate-spin' : 'text-brand-accent'}`} />
                                                    {isGeneratingCards ? 'Erstelle...' : 'Karteikarten'}
                                                </button>
                                                <button 
                                                    onClick={(e) => handleDelete(block.id, e)} 
                                                    className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg"
                                                    title="Löschen"
                                                >
                                                    <TrashIcon className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </div>
                                        
                                        <div className="prose prose-invert max-w-none bg-brand-bg/30 p-6 rounded-xl">
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{block.content}</ReactMarkdown>
                                        </div>
                                    </div>
                                );
                            })()
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-brand-text-secondary opacity-50">
                                <FolderOpenIcon className="w-24 h-24 mb-4" />
                                <p className="text-lg">Wähle einen Eintrag aus der Leiste links.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default KnowledgeBase;

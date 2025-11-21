
import React, { useState, useEffect } from 'react';
import { getKnowledgeBlocks, deleteKnowledgeBlock } from '../services/knowledgeService';
import type { KnowledgeBlock } from '../types';
import { XMarkIcon, BookmarkIcon, TrashIcon, PaperClipIcon } from './icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface KnowledgeBaseProps {
    onClose: () => void;
}

const KnowledgeBase: React.FC<KnowledgeBaseProps> = ({ onClose }) => {
    const [blocks, setBlocks] = useState<KnowledgeBlock[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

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

    const handleDelete = async (id: number) => {
        if (window.confirm('Möchtest du diesen Wissensblock wirklich löschen?')) {
            try {
                await deleteKnowledgeBlock(id);
                setBlocks(prev => prev.filter(b => b.id !== id));
            } catch (e) {
                setError('Konnte den Block nicht löschen.');
            }
        }
    };

    return (
        <div className="fixed inset-0 bg-brand-bg/90 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-4xl bg-brand-surface rounded-2xl shadow-2xl flex flex-col h-[85vh]">
                <div className="p-4 border-b border-brand-primary flex items-center justify-between">
                    <div className="flex items-center gap-3">
                         <BookmarkIcon className="w-8 h-8 text-brand-accent" />
                         <div>
                            <h2 className="text-xl font-bold text-brand-text">Meine Wissens-Datenbank</h2>
                            <p className="text-xs text-brand-text-secondary">Gespeichertes Wissen aus deinen Chats</p>
                         </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-brand-primary">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    {isLoading ? (
                         <div className="text-center p-8 text-brand-text-secondary">Lade Wissen...</div>
                    ) : error ? (
                         <div className="text-center p-8 text-red-400">{error}</div>
                    ) : blocks.length === 0 ? (
                        <div className="text-center p-12 opacity-50">
                            <BookmarkIcon className="w-16 h-16 mx-auto mb-4" />
                            <p>Noch kein Wissen gespeichert. Klicke im Chat auf das Bookmark-Symbol.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4">
                            {blocks.map(block => (
                                <div key={block.id} className="bg-brand-primary/30 border border-brand-primary rounded-xl p-5 hover:border-brand-accent/50 transition-colors">
                                    <div className="flex justify-between items-start mb-3">
                                        <h3 className="font-bold text-lg text-brand-accent">{block.topic}</h3>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-brand-text-secondary">
                                                {new Date(block.created_at).toLocaleDateString()}
                                            </span>
                                            <button onClick={() => handleDelete(block.id)} className="p-1 hover:bg-red-500/20 rounded text-brand-text-secondary hover:text-red-400">
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                    
                                    {block.source_document && (
                                        <div className="flex items-center gap-2 text-xs text-brand-text-secondary mb-3 bg-black/20 p-1.5 rounded w-fit">
                                            <PaperClipIcon className="w-3 h-3" />
                                            <span>Quelle: {block.source_document}</span>
                                        </div>
                                    )}

                                    <div className="prose prose-sm prose-invert max-w-none bg-brand-bg/50 p-4 rounded-lg">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{block.content}</ReactMarkdown>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default KnowledgeBase;

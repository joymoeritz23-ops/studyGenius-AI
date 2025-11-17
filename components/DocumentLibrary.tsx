import React, { useState, useEffect, useRef } from 'react';
import type { Document, DocumentContext } from '../types';
import { getDocuments, uploadDocument, deleteDocument, getDocumentContent } from '../services/documentService';
import { saveSupabaseCredentials, clearSupabaseCredentials, getSupabaseCredentials, isSupabaseConfigured } from '../services/supabaseClient';
import { BookOpenIcon, ArrowUpOnSquareIcon, DocumentTextIcon, TrashIcon, CheckCircleIcon } from './icons';

interface DocumentLibraryProps {
    onSetDocumentContext: (doc: DocumentContext | null) => void;
    activeDocumentName: string | null;
}

const DocumentLibrary: React.FC<DocumentLibraryProps> = ({ onSetDocumentContext, activeDocumentName }) => {
    const [configured, setConfigured] = useState(() => isSupabaseConfigured());
    const [documents, setDocuments] = useState<Document[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    
    const initialCredentials = getSupabaseCredentials();
    const [formUrl, setFormUrl] = useState(initialCredentials.url || '');
    const [formKey, setFormKey] = useState(initialCredentials.key || '');

    useEffect(() => {
        if (configured) {
            const fetchDocuments = async () => {
                setIsLoading(true);
                setError(null);
                try {
                    const docs = await getDocuments();
                    setDocuments(docs);
                } catch (e) {
                    setError(e instanceof Error ? e.message : 'Verbindung fehlgeschlagen. Bitte prüfen Sie Ihre Anmeldedaten.');
                    setConfigured(false); // Config is bad, revert to form
                } finally {
                    setIsLoading(false);
                }
            };
            fetchDocuments();
        } else {
            setDocuments([]); // Clear documents if not configured
        }
    }, [configured]);

    const handleSaveConfig = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        try {
            saveSupabaseCredentials(formUrl, formKey);
            setConfigured(true); // Trigger the useEffect to fetch docs
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Konfiguration fehlgeschlagen. Bitte prüfen Sie URL und Key.');
        }
    };
    
    const handleResetConfig = () => {
        if (window.confirm('Möchten Sie die Supabase-Konfiguration zurücksetzen?')) {
            clearSupabaseCredentials();
            onSetDocumentContext(null);
            setFormUrl('');
            setFormKey('');
            setError("Konfiguration zurückgesetzt. Bitte geben Sie Ihre Daten erneut ein.");
            setConfigured(false);
        }
    };

    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            try {
                setIsLoading(true);
                setError(null);
                await uploadDocument(file);
                const docs = await getDocuments(); // Refetch
                setDocuments(docs);
            } catch (e) {
                setError(e instanceof Error ? e.message : 'Upload fehlgeschlagen');
            } finally {
                setIsLoading(false);
            }
        }
        if(fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const handleDelete = async (doc: Document) => {
        if (window.confirm(`Möchtest du "${doc.file_name}" wirklich löschen?`)) {
             try {
                setIsLoading(true);
                setError(null);
                await deleteDocument(doc);
                if (activeDocumentName === doc.file_name) {
                    onSetDocumentContext(null);
                }
                setDocuments(prev => prev.filter(d => d.id !== doc.id));
            } catch(e) {
                setError(e instanceof Error ? e.message : 'Löschen fehlgeschlagen');
            } finally {
                setIsLoading(false);
            }
        }
    };

    const handleSelect = async (doc: Document) => {
        if (activeDocumentName === doc.file_name) {
            onSetDocumentContext(null);
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const { blob } = await getDocumentContent(doc.storage_path);
            const mimeType = blob.type || 'application/octet-stream';

            if (mimeType.startsWith('image/')) {
                const base64Data = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                });
                onSetDocumentContext({ name: doc.file_name, mimeType, content: `[Bildkontext: ${doc.file_name}]`, base64Data });
            } else if (mimeType === 'application/pdf') {
                onSetDocumentContext({ name: doc.file_name, mimeType, content: `[PDF Kontext: ${doc.file_name}. Der Inhalt von PDFs kann derzeit nicht gelesen werden, aber GENIUS weiß, dass du es als Referenz verwendest.]` });
            } else { // Text files
                const content = await blob.text();
                onSetDocumentContext({ name: doc.file_name, mimeType, content });
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Fehler beim Laden des Inhalts');
        } finally {
            setIsLoading(false);
        }
    };

    const renderContent = () => {
        if (!configured) {
            return (
                <form onSubmit={handleSaveConfig}>
                    <p className="text-sm text-brand-text-secondary mb-3">
                        Geben Sie Ihre Supabase-Zugangsdaten ein. Sie finden diese in Ihren Projekteinstellungen unter "Settings" &gt; "API".
                    </p>
                    <div className="space-y-3">
                        <input
                            type="url"
                            value={formUrl}
                            onChange={(e) => setFormUrl(e.target.value)}
                            placeholder="Ihre Supabase URL"
                            required
                            className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                        />
                        <input
                            type="text"
                            value={formKey}
                            onChange={(e) => setFormKey(e.target.value)}
                            placeholder="Ihr Supabase Anon Key"
                            required
                            className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
                        />
                    </div>
                    <button type="submit" disabled={isLoading} className="mt-4 w-full bg-brand-accent text-white font-bold py-2 px-3 rounded-lg hover:bg-teal-400 transition-colors text-sm disabled:bg-brand-secondary disabled:cursor-not-allowed">
                        {isLoading ? 'Verbinde...' : 'Speichern & Verbinden'}
                    </button>
                </form>
            );
        }

        if (isLoading && documents.length === 0) {
             return <p className="text-sm text-brand-text-secondary text-center p-4">Lade Dokumente...</p>;
        }

        return (
            <>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                    {documents.length === 0 ? (
                        <p className="text-sm text-brand-text-secondary">Noch keine Dokumente. Lade dein erstes hoch!</p>
                    ) : (
                        documents.map(doc => (
                            <div key={doc.id} className={`flex items-center justify-between p-2 rounded-lg transition-colors ${activeDocumentName === doc.file_name ? 'bg-brand-accent/20' : 'hover:bg-brand-primary'}`}>
                                <button onClick={() => handleSelect(doc)} className="flex-1 flex items-center gap-3 text-left">
                                    {activeDocumentName === doc.file_name 
                                        ? <CheckCircleIcon className="w-5 h-5 text-brand-accent flex-shrink-0" />
                                        : <DocumentTextIcon className="w-5 h-5 text-brand-secondary flex-shrink-0" />
                                    }
                                    <span className="text-sm text-brand-text truncate" title={doc.file_name}>{doc.file_name}</span>
                                </button>
                                <button onClick={() => handleDelete(doc)} className="p-1 rounded-md hover:bg-red-500/20" title="Löschen">
                                    <TrashIcon className="w-4 h-4 text-brand-text-secondary" />
                                </button>
                            </div>
                        ))
                    )}
                </div>
                <button onClick={handleResetConfig} className="text-xs text-brand-text-secondary hover:text-white mt-4 w-full text-center">
                    Konfiguration zurücksetzen
                </button>
            </>
        );
    };

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <BookOpenIcon className="w-6 h-6 text-brand-accent" />
                    <span>Meine Lernmaterialien</span>
                </div>
                {configured && (
                    <button onClick={handleUploadClick} className="p-1 rounded-md hover:bg-brand-primary" title="Neues Dokument hochladen" disabled={isLoading}>
                        <ArrowUpOnSquareIcon className="w-6 h-6 text-brand-text-secondary" />
                    </button>
                )}
                 <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".txt,.md,.pdf,.png,.jpg,.jpeg" style={{ display: 'none' }} disabled={isLoading} />
            </h3>
            
            {error && <p className="text-sm mb-2 p-2 rounded-md bg-red-500/10 text-red-400">{error}</p>}
            
            {renderContent()}
        </div>
    );
};

export default DocumentLibrary;
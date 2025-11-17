
import React from 'react';
import { PlayCircleIcon, DocumentAddIcon, CollectionIcon } from './icons';

const QuickActions: React.FC = () => {
    const actions = [
        { label: 'Lernsession starten', icon: PlayCircleIcon, action: () => console.log('Start Learning') },
        { label: 'Neue Notiz', icon: DocumentAddIcon, action: () => console.log('New Note') },
        { label: 'Karteikarten', icon: CollectionIcon, action: () => console.log('Flashcards') },
    ];

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold mb-4">Quick Actions</h3>
            <div className="grid grid-cols-3 gap-4">
                {actions.map((action, index) => (
                    <button 
                        key={index}
                        onClick={action.action}
                        className="flex flex-col items-center justify-center gap-2 p-3 bg-brand-primary rounded-lg hover:bg-brand-secondary transition-colors text-center"
                    >
                        <action.icon className="w-6 h-6 text-brand-accent" />
                        <span className="text-xs font-medium text-brand-text-secondary">{action.label}</span>
                    </button>
                ))}
            </div>
        </div>
    );
};

export default QuickActions;

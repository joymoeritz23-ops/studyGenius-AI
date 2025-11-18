import React from 'react';
import { PlayCircleIcon, DocumentAddIcon, CollectionIcon, WaterDropIcon, DocumentCheckIcon } from './icons';
import { useNotifications } from './Notifications';

interface QuickActionsProps {
    onStartTestPrep: (topic: string) => void;
}

const QuickActions: React.FC<QuickActionsProps> = ({ onStartTestPrep }) => {
    const { addNotification } = useNotifications();

    const scrollToAndFocus = (sectionId: string, inputId?: string) => {
        const element = document.getElementById(sectionId);
        element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (inputId) {
            setTimeout(() => {
                const inputElement = document.getElementById(inputId);
                inputElement?.focus();
            }, 500); // Verzögerung für die Scroll-Animation
        }
    };

    const handleTestPrepClick = () => {
        const topic = window.prompt("Für welches Thema möchtest du eine Probeklausur starten?");
        if (topic && topic.trim()) {
            onStartTestPrep(topic.trim());
        }
    };

    const actions = [
        { label: 'Start Learning', icon: PlayCircleIcon, action: () => scrollToAndFocus('timer-section') },
        { label: 'New Note', icon: DocumentAddIcon, action: () => scrollToAndFocus('genius-coach-section', 'genius-chat-input') },
        { label: 'Flashcards', icon: CollectionIcon, action: () => scrollToAndFocus('flashcards-section') },
        { label: 'Test-Prep', icon: DocumentCheckIcon, action: handleTestPrepClick },
        { label: 'Water Break', icon: WaterDropIcon, action: () => {
            addNotification('Kurze Pause!', 'Zeit für ein Glas Wasser, um hydriert zu bleiben! 💧', 'achievement');
        }},
    ];

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-bold mb-4 text-brand-text">QUICK ACTIONS</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {actions.map((action, index) => (
                    <button 
                        key={index}
                        onClick={action.action}
                        className="flex flex-col items-center justify-center gap-2 p-3 bg-brand-primary rounded-lg hover:bg-brand-secondary/50 transition-colors text-center aspect-square"
                    >
                        <action.icon className="w-8 h-8 text-brand-accent" />
                        <span className="text-xs font-medium text-brand-text-secondary">{action.label}</span>
                    </button>
                ))}
            </div>
        </div>
    );
};

export default QuickActions;
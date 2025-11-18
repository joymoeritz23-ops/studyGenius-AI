import React, { useState } from 'react';
import { ClockIcon, BookOpenIcon, FireIcon, TrashIcon, DocumentAddIcon } from './icons';

interface ScheduleItem {
  id: string;
  time: string;
  description: string;
  completed: boolean;
}

interface ScheduleProps {
  items: ScheduleItem[];
  onAddItem: (item: Omit<ScheduleItem, 'id' | 'completed'>) => void;
  onRemoveItem: (id: string) => void;
  onToggleItem: (id: string) => void;
}

const Schedule: React.FC<ScheduleProps> = ({ items, onAddItem, onRemoveItem, onToggleItem }) => {
    const [isAdding, setIsAdding] = useState(false);
    const [newTime, setNewTime] = useState('12:00');
    const [newDescription, setNewDescription] = useState('');

    const handleAdd = () => {
        if (newTime && newDescription.trim()) {
            onAddItem({ time: newTime, description: newDescription.trim() });
            setNewDescription('');
            setIsAdding(false);
        }
    };

    return (
        <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold text-brand-text">HEUTE</h3>
                 <button 
                    onClick={() => setIsAdding(!isAdding)}
                    className="p-1.5 rounded-md hover:bg-brand-primary transition-colors"
                    title={isAdding ? "Abbrechen" : "Neuen Eintrag hinzufügen"}
                 >
                    <DocumentAddIcon className="w-6 h-6 text-brand-text-secondary" />
                </button>
            </div>
            
            <div className="space-y-2">
                {items.map((item, index) => (
                    <div key={item.id} className="flex items-center bg-brand-primary p-3 rounded-lg group">
                        <button onClick={() => onToggleItem(item.id)} className="flex items-center gap-3 flex-grow text-left">
                            {index % 2 === 0 ? <ClockIcon className="w-5 h-5 text-brand-accent flex-shrink-0" /> : <BookOpenIcon className="w-5 h-5 text-brand-accent flex-shrink-0" />}
                            <div>
                                <span className={`text-brand-text text-sm font-medium ${item.completed ? 'line-through text-brand-text-secondary' : ''}`}>{item.description}</span>
                                <p className={`text-xs text-brand-text-secondary ${item.completed ? 'line-through' : ''}`}>{item.time}</p>
                            </div>
                        </button>
                        <div className="ml-auto flex items-center gap-2">
                            {index === 0 && (
                                <div className={`w-6 h-6 rounded-full border-2 ${item.completed ? 'border-brand-secondary' : 'border-brand-accent'} flex items-center justify-center`}>
                                    <FireIcon className={`w-4 h-4 ${item.completed ? 'text-brand-secondary' : 'text-brand-accent'}`} />
                                </div>
                            )}
                            <button onClick={() => onRemoveItem(item.id)} className="p-1 rounded-md hover:bg-brand-secondary/50 opacity-0 group-hover:opacity-100 transition-opacity">
                                <TrashIcon className="w-4 h-4 text-red-400" />
                            </button>
                        </div>
                    </div>
                ))}
                
                {items.length === 0 && !isAdding && (
                    <p className="text-sm text-brand-text-secondary text-center py-4">Dein Tag ist noch leer. Füge einen neuen Eintrag hinzu!</p>
                )}
            </div>

            {isAdding && (
                <div className="mt-4 pt-4 border-t border-brand-primary animate-fade-in">
                    <div className="flex gap-2">
                         <input 
                            type="time"
                            value={newTime}
                            onChange={(e) => setNewTime(e.target.value)}
                            className="bg-brand-bg border border-brand-secondary rounded-lg py-1 px-2 text-sm w-24"
                        />
                        <input 
                            type="text"
                            value={newDescription}
                            onChange={(e) => setNewDescription(e.target.value)}
                            placeholder="Beschreibung..."
                            className="flex-grow bg-brand-bg border border-brand-secondary rounded-lg py-1 px-2 text-sm"
                        />
                    </div>
                    <button onClick={handleAdd} className="w-full mt-2 bg-brand-accent text-brand-bg font-semibold text-sm py-2 rounded-lg hover:bg-brand-accent-hover transition-colors">
                        Hinzufügen
                    </button>
                </div>
            )}
        </div>
    );
};

export default Schedule;

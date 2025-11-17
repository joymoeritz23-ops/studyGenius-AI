import React, { useState, useCallback, createContext, useContext, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { TrophyIcon, ArrowTrendingUpIcon, XMarkIcon } from './icons';

type NotificationType = 'achievement' | 'level';

interface Notification {
  id: number;
  title: string;
  message: string;
  type: NotificationType;
}

interface NotificationsContextType {
  addNotification: (title: string, message: string, type: NotificationType) => void;
}

const NotificationsContext = createContext<NotificationsContextType | null>(null);

let id = 0;

export const useNotifications = () => {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationsProvider (included in GamificationProvider)');
  }
  return context;
};

const NotificationComponent: React.FC<Notification & { onDismiss: (id: number) => void }> = ({ id, title, message, type, onDismiss }) => {
    
    React.useEffect(() => {
        const timer = setTimeout(() => onDismiss(id), 5000);
        return () => clearTimeout(timer);
    }, [id, onDismiss]);
    
    const Icon = type === 'achievement' ? TrophyIcon : ArrowTrendingUpIcon;
    const iconColor = type === 'achievement' ? 'text-yellow-400' : 'text-green-400';

    return (
        <div className="bg-brand-surface border border-brand-primary shadow-lg rounded-xl p-4 flex items-start gap-3 w-80 animate-fade-in">
            <Icon className={`w-8 h-8 ${iconColor} flex-shrink-0 mt-1`} />
            <div className="flex-1">
                <h4 className="font-bold text-brand-text">{title}</h4>
                <p className="text-sm text-brand-text-secondary">{message}</p>
            </div>
            <button onClick={() => onDismiss(id)} className="p-1 rounded-full hover:bg-brand-primary">
                <XMarkIcon className="w-4 h-4 text-brand-secondary" />
            </button>
        </div>
    );
};


export const NotificationContainer: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    
    const addNotification = useCallback((title: string, message: string, type: NotificationType) => {
        setNotifications(current => [...current, { id: id++, title, message, type }]);
    }, []);

    const removeNotification = useCallback((idToRemove: number) => {
        setNotifications(current => current.filter(n => n.id !== idToRemove));
    }, []);

    return (
         <NotificationsContext.Provider value={{ addNotification }}>
            {/* FIX: Render children so this component can act as a provider wrapper */}
            {children}
            {createPortal(
                <div className="fixed top-4 right-4 z-50 space-y-3">
                    {notifications.map(n => (
                        <NotificationComponent key={n.id} {...n} onDismiss={removeNotification} />
                    ))}
                </div>,
                document.body
            )}
        </NotificationsContext.Provider>
    );
};

// Note: To use useNotifications, you need to render NotificationContainer somewhere in your app.
// It's recommended to do this at the root level, like in App.tsx.

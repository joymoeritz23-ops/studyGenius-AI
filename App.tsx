
import React from 'react';
import Dashboard from './components/Dashboard';
import { GamificationProvider } from './hooks/useGamification';
import { NotificationContainer } from './components/Notifications';

const App: React.FC = () => {
  return (
    // FIX: Wrap GamificationProvider with NotificationContainer to provide the notification context.
    <NotificationContainer>
      <GamificationProvider>
        <div className="min-h-screen bg-brand-bg font-sans p-4 sm:p-6 lg:p-8">
          <main className="max-w-7xl mx-auto">
            <Dashboard />
          </main>
        </div>
      </GamificationProvider>
    </NotificationContainer>
  );
};

export default App;

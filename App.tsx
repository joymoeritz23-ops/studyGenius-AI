
import React from 'react';
import Dashboard from './components/Dashboard';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-brand-bg font-sans p-4 sm:p-6 lg:p-8">
      <main className="max-w-7xl mx-auto">
        <Dashboard />
      </main>
    </div>
  );
};

export default App;

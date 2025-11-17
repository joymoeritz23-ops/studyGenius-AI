
import React from 'react';
import type { Stat } from '../types';
import { ClockIcon, CheckCircleIcon, ChartBarIcon } from './icons';

const statsData: Stat[] = [
  { label: 'Lernzeit', value: '2h 15min', icon: ClockIcon },
  { label: 'Erledigt', value: '8/12', icon: CheckCircleIcon },
  { label: 'Fokus Score', value: '87%', icon: ChartBarIcon },
];

const Stats: React.FC = () => {
  return (
    <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold">Heutige Statistik</h3>
        <p className="text-sm font-bold text-brand-accent">🔥 Streak: 12 Tage</p>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {statsData.map((stat, index) => (
          <div key={index} className="flex flex-col items-center justify-center gap-2 p-3 bg-brand-primary rounded-lg text-center">
            <stat.icon className="w-6 h-6 text-brand-text-secondary" />
            <p className="text-lg font-bold text-brand-text">{stat.value}</p>
            <p className="text-xs text-brand-text-secondary">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Stats;

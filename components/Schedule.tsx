
import React from 'react';
import type { Task } from '../types';
import { ClockIcon, BookOpenIcon, BeakerIcon } from './icons';

const scheduleData: Task[] = [
  { time: '10:00', title: 'Mathe Klausurvorbereitung', icon: ClockIcon },
  { time: '14:00', title: 'Bio Hausaufgaben', icon: BeakerIcon },
  { time: '16:00', title: 'Englisch Vokabeln lernen', icon: BookOpenIcon },
];

const Schedule: React.FC = () => {
  return (
    <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
      <h3 className="text-lg font-bold mb-4">Heute</h3>
      <ul className="space-y-3">
        {scheduleData.map((task, index) => (
          <li key={index} className="flex items-center gap-4">
            <div className="p-2 bg-brand-primary rounded-lg">
              <task.icon className="w-5 h-5 text-brand-accent" />
            </div>
            <div>
              <p className="font-semibold">{task.title}</p>
              <p className="text-sm text-brand-text-secondary">{task.time}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Schedule;

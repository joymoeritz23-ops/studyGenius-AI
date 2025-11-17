
import React, { useState, useMemo } from 'react';
import type { Subject } from '../types';
import { AcademicCapIcon, ChevronDownIcon, ArrowUpIcon, ArrowDownIcon, MinusIcon } from './icons';

const initialSubjects: Subject[] = [
    {
      name: 'Mathematik',
      trend: 'up',
      forecast: '1.9',
      categories: [
        { name: 'Klausuren', weight: 0.5, items: [{ name: 'Klausur 1', grade: 2.0 }, { name: 'Klausur 2', grade: 1.7 }] },
        { name: 'Mündlich', weight: 0.3, items: [{ name: 'Mitarbeit', grade: 2.3 }] },
        { name: 'Hausaufgaben', weight: 0.2, items: [{ name: 'Abgabe 1', grade: 1.0 }, { name: 'Abgabe 2', grade: 3.0 }] },
      ],
    },
    {
        name: 'Physik',
        trend: 'stable',
        forecast: '2.4',
        categories: [
          { name: 'Klausuren', weight: 0.6, items: [{ name: 'Test 1', grade: 2.7 }, { name: 'Test 2', grade: 2.3 }] },
          { name: 'Protokolle', weight: 0.4, items: [{ name: 'Versuch A', grade: 2.0 }] },
        ],
    },
];

const calculateCategoryAverage = (items: { grade: number }[]) => {
    if (items.length === 0) return 0;
    const total = items.reduce((sum, item) => sum + item.grade, 0);
    return total / items.length;
};

const calculateOverallGrade = (categories: { name: string; weight: number; items: { grade: number }[] }[]) => {
    const totalWeight = categories.reduce((sum, cat) => sum + cat.weight, 0);
    if (totalWeight === 0) return '0.0';
    
    const weightedSum = categories.reduce((sum, cat) => {
        const categoryAvg = calculateCategoryAverage(cat.items);
        return sum + categoryAvg * cat.weight;
    }, 0);

    return (weightedSum / totalWeight).toFixed(1);
};


const TrendIcon: React.FC<{ trend: 'up' | 'down' | 'stable' }> = ({ trend }) => {
    switch (trend) {
        case 'up':
            return <ArrowUpIcon className="w-4 h-4 text-green-400 transform -rotate-45" />;
        case 'down':
            return <ArrowDownIcon className="w-4 h-4 text-red-400 transform rotate-45" />;
        case 'stable':
            return <MinusIcon className="w-4 h-4 text-brand-secondary" />;
        default:
            return null;
    }
}

const SubjectItem: React.FC<{ subject: Subject }> = ({ subject }) => {
    const [isOpen, setIsOpen] = useState(false);
    const overallGrade = useMemo(() => calculateOverallGrade(subject.categories), [subject.categories]);

    return (
        <div className="bg-brand-primary rounded-lg overflow-hidden">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex items-center justify-between p-3 text-left">
                <div className="flex items-center gap-3">
                    <div className="bg-brand-secondary p-2 rounded-md"><TrendIcon trend={subject.trend} /></div>
                    <div>
                        <p className="font-bold text-brand-text">{subject.name}</p>
                        <p className="text-xs text-brand-text-secondary">Prognose: {subject.forecast}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-brand-accent">{overallGrade}</span>
                    <ChevronDownIcon className={`w-5 h-5 text-brand-secondary transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </div>
            </button>
            {isOpen && (
                <div className="px-3 pb-3 bg-brand-primary/50">
                    <div className="border-t border-brand-secondary/50 pt-3 mt-2">
                        {subject.categories.map(category => (
                            <div key={category.name} className="mb-2 last:mb-0">
                                <div className="flex justify-between items-baseline mb-1">
                                    <p className="text-sm font-semibold text-brand-text">{category.name}</p>
                                    <p className="text-xs text-brand-text-secondary">Gewichtung: {category.weight * 100}%</p>
                                </div>
                                <ul className="list-disc list-inside pl-2 text-sm text-brand-text-secondary space-y-1">
                                    {category.items.map(item => (
                                        <li key={item.name} className="flex justify-between">
                                            <span>{item.name}</span>
                                            <span>Note: {item.grade.toFixed(1)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const GradeTracker: React.FC = () => {
  const [subjects] = useState<Subject[]>(initialSubjects);

  return (
    <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
      <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
        <AcademicCapIcon className="w-6 h-6 text-brand-accent"/>
        Noten & Analyse
      </h3>
      <div className="space-y-3">
        {subjects.map(subject => <SubjectItem key={subject.name} subject={subject} />)}
      </div>
    </div>
  );
};

export default GradeTracker;
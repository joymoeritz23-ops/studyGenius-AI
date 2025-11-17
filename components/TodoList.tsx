
import React, { useState, useMemo } from 'react';
import type { Todo } from '../types';
import { ClipboardListIcon, TrashIcon } from './icons';

const TodoList: React.FC = () => {
  const [todos, setTodos] = useState<Todo[]>([
    { id: 1, text: 'Mathe-Übungsaufgaben lösen', completed: false },
    { id: 2, text: 'Kapitel 5 in Bio lesen', completed: true },
    { id: 3, text: 'Englisch-Vokabeln wiederholen', completed: false },
  ]);
  const [newTodoText, setNewTodoText] = useState('');

  const addTodo = () => {
    if (newTodoText.trim() === '') return;
    const newTodo: Todo = {
      id: Date.now(),
      text: newTodoText,
      completed: false,
    };
    setTodos([...todos, newTodo]);
    setNewTodoText('');
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      addTodo();
    }
  };

  const toggleTodo = (id: number) => {
    setTodos(
      todos.map(todo =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      )
    );
  };
  
  const deleteTodo = (id: number) => {
    setTodos(todos.filter(todo => todo.id !== id));
  };
  
  const completedCount = useMemo(() => todos.filter(t => t.completed).length, [todos]);
  const totalCount = todos.length;
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <div className="bg-brand-surface rounded-xl p-6 shadow-lg">
      <h3 className="text-lg font-bold mb-2 flex items-center gap-2">
        <ClipboardListIcon className="w-6 h-6 text-brand-accent"/>
        Dynamische ToDo-Liste
      </h3>
      
      <div className="w-full bg-brand-primary rounded-full h-2.5 mb-4">
        <div className="bg-brand-accent h-2.5 rounded-full" style={{ width: `${progress}%`, transition: 'width 0.3s ease-in-out' }}></div>
      </div>

      <div className="flex items-center gap-2 mb-4">
          <input
            type="text"
            value={newTodoText}
            onChange={(e) => setNewTodoText(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Neue Aufgabe hinzufügen..."
            className="flex-1 bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text text-sm"
          />
          <button onClick={addTodo} className="bg-brand-accent text-white font-bold py-2 px-3 rounded-lg hover:bg-teal-400 transition-colors text-sm">
            Add
          </button>
      </div>

      <ul className="space-y-2 max-h-48 overflow-y-auto pr-2">
        {todos.map((todo) => (
          <li key={todo.id} className="flex items-center gap-3 p-2 bg-brand-primary rounded-lg group">
            <input
              type="checkbox"
              checked={todo.completed}
              onChange={() => toggleTodo(todo.id)}
              className="w-5 h-5 rounded bg-brand-secondary border-brand-secondary text-brand-accent focus:ring-brand-accent cursor-pointer"
            />
            <span className={`flex-1 text-sm ${todo.completed ? 'line-through text-brand-text-secondary' : 'text-brand-text'}`}>
              {todo.text}
            </span>
            <button onClick={() => deleteTodo(todo.id)} className="text-brand-secondary opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity">
                <TrashIcon className="w-5 h-5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default TodoList;

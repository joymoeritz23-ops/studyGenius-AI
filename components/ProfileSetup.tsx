import React, { useState } from 'react';
import type { UserProfile } from '../types';
import { saveProfile } from '../services/profileService';
import { saveSupabaseCredentials, getSupabaseCredentials } from '../services/supabaseClient';
import { SparklesIcon, ChevronDownIcon } from './icons';

interface ProfileSetupProps {
    onProfileSaved: (profile: UserProfile) => void;
}

const SQL_CODE_SNIPPET = `-- Erstellt die Tabelle zum Speichern von Dokument-Metadaten
CREATE TABLE IF NOT EXISTS userprofildocument (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE
);

-- Erstellt die Tabelle zum Speichern des einzelnen Nutzerprofils
CREATE TABLE IF NOT EXISTS profiles (
  id BIGINT PRIMARY KEY, -- Wir verwenden immer die ID 1 für dieses Einzelbenutzer-Setup
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  name TEXT NOT NULL,
  grade TEXT NOT NULL,
  subjects TEXT NOT NULL,
  goals TEXT NOT NULL,
  worries TEXT NOT NULL,
  bedtime TIME WITHOUT TIME ZONE NOT NULL,
  wake_up_time TIME WITHOUT TIME ZONE NOT NULL,
  country TEXT NOT NULL
);

-- Erstellt den Storage Bucket für die Datei-Uploads.
INSERT INTO storage.buckets (id, name, public)
VALUES ('user_profile_documents', 'user_profile_documents', TRUE)
ON CONFLICT (id) DO NOTHING;

-- SICHERHEITS-RICHTLINIEN (ROW LEVEL SECURITY)
-- Führen Sie diesen Abschnitt nur aus, wenn Sie die Sicherheitseinstellungen zum ersten Mal vornehmen.
ALTER TABLE userprofildocument ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Anon R/W for userprofildocument"
ON userprofildocument FOR ALL USING (TRUE) WITH CHECK (TRUE);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public Anon R/W for profiles"
ON profiles FOR ALL USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "Public Anon R/W for storage bucket"
ON storage.objects FOR ALL
USING (bucket_id = 'user_profile_documents')
WITH CHECK (bucket_id = 'user_profile_documents');
`;

const ProfileSetup: React.FC<ProfileSetupProps> = ({ onProfileSaved }) => {
    const initialCredentials = getSupabaseCredentials();
    const [formUrl, setFormUrl] = useState(initialCredentials.url || '');
    const [formKey, setFormKey] = useState(initialCredentials.key || '');

    const [name, setName] = useState('');
    const [grade, setGrade] = useState('');
    const [country, setCountry] = useState('DE');
    const [subjects, setSubjects] = useState('');
    const [goals, setGoals] = useState('');
    const [worries, setWorries] = useState('');
    const [bedtime, setBedtime] = useState('22:00');
    const [wakeUpTime, setWakeUpTime] = useState('07:00');
    
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);
        
        try {
            // 1. Save Supabase credentials first
            saveSupabaseCredentials(formUrl, formKey);

            // 2. Then, create and save the profile
            const profileData: UserProfile = {
                name,
                grade,
                subjects,
                goals,
                worries,
                bedtime,
                wake_up_time: wakeUpTime,
                country,
            };
            
            const saved = await saveProfile(profileData);
            onProfileSaved(saved);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Ein unbekannter Fehler ist aufgetreten.');
            setIsLoading(false);
        }
    };

    const isFormValid = name && grade && subjects && goals && worries && bedtime && wakeUpTime && formUrl && formKey && country;

    return (
        <div className="fixed inset-0 bg-brand-bg z-50 flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-2xl bg-brand-surface rounded-xl shadow-2xl p-8 overflow-y-auto max-h-full">
                <div className="text-center mb-6">
                    <SparklesIcon className="w-12 h-12 text-brand-accent mx-auto mb-2" />
                    <h1 className="text-3xl font-bold text-brand-text">Willkommen bei StudyGenius AI!</h1>
                    <p className="text-brand-text-secondary mt-2">Lass uns dein Lernprofil und die Datenbankverbindung einrichten.</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Database Config Section */}
                    <div className="space-y-4 p-4 border border-brand-primary rounded-lg">
                        <h2 className="text-lg font-semibold text-brand-text">1. Datenbank-Konfiguration (Einmalig)</h2>
                        <p className="text-sm text-brand-text-secondary">
                            Verbinde die App mit deiner Supabase-Datenbank. Du findest die Daten in deinen Projekteinstellungen unter "API".
                        </p>
                        <input type="url" value={formUrl} onChange={e => setFormUrl(e.target.value)} required placeholder="Ihre Supabase Projekt-URL" className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"/>
                        <input type="text" value={formKey} onChange={e => setFormKey(e.target.value)} required placeholder="Ihr Supabase Anon Key" className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"/>
                        
                        <details className="group">
                            <summary className="cursor-pointer text-sm text-brand-text-secondary hover:text-brand-text list-none flex items-center justify-between">
                                <span>Benötigst du den SQL-Code zum Einrichten der Tabellen?</span>
                                <ChevronDownIcon className="w-5 h-5 group-open:rotate-180 transition-transform" />
                            </summary>
                            <div className="mt-2 bg-brand-bg p-3 rounded-md">
                                <p className="text-xs text-brand-text-secondary mb-2">Führe diesen Code einmal im "SQL Editor" deines Supabase-Projekts aus.</p>
                                <pre className="text-xs whitespace-pre-wrap bg-black/20 p-2 rounded text-gray-300 max-h-32 overflow-auto"><code>{SQL_CODE_SNIPPET}</code></pre>
                            </div>
                        </details>
                    </div>

                    {/* Profile Section */}
                    <div className="space-y-4 p-4 border border-brand-primary rounded-lg">
                        <h2 className="text-lg font-semibold text-brand-text">2. Dein Lernprofil</h2>
                         <div>
                            <label htmlFor="name" className="block text-sm font-medium text-brand-text-secondary mb-1">Wie soll GENIUS dich nennen?</label>
                            <input type="text" id="name" value={name} onChange={e => setName(e.target.value)} required placeholder="z.B. Alex" className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"/>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="grade" className="block text-sm font-medium text-brand-text-secondary mb-1">Klasse / Ausbildung</label>
                                <input type="text" id="grade" value={grade} onChange={e => setGrade(e.target.value)} required placeholder="z.B. 11. Klasse" className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"/>
                            </div>
                            <div>
                                <label htmlFor="country" className="block text-sm font-medium text-brand-text-secondary mb-1">Land</label>
                                <select id="country" value={country} onChange={e => setCountry(e.target.value)} required className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text">
                                    <option value="DE">Deutschland</option>
                                    <option value="AT">Österreich</option>
                                    <option value="CH">Schweiz</option>
                                    <option value="US">United States</option>
                                    <option value="GB">United Kingdom</option>
                                    <option value="FR">France</option>
                                    <option value="ES">Spanien</option>
                                </select>
                            </div>
                        </div>

                         <div>
                            <label htmlFor="subjects" className="block text-sm font-medium text-brand-text-secondary mb-1">Deine wichtigsten Fächer</label>
                            <input type="text" id="subjects" value={subjects} onChange={e => setSubjects(e.target.value)} required placeholder="z.B. Mathe, Physik, Englisch" className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"/>
                        </div>

                        <div>
                            <label htmlFor="goals" className="block text-sm font-medium text-brand-text-secondary mb-1">Was sind deine größten Lernziele?</label>
                            <textarea id="goals" value={goals} onChange={e => setGoals(e.target.value)} required rows={2} placeholder="z.B. Ich möchte mein Abitur mit 1,5 schaffen." className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text resize-none"></textarea>
                        </div>

                        <div>
                            <label htmlFor="worries" className="block text-sm font-medium text-brand-text-secondary mb-1">Was bereitet dir Sorgen?</label>
                            <textarea id="worries" value={worries} onChange={e => setWorries(e.target.value)} required rows={2} placeholder="z.B. Ich habe große Prüfungsangst." className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text resize-none"></textarea>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="bedtime" className="block text-sm font-medium text-brand-text-secondary mb-1">Schlafenszeit</label>
                                <input type="time" id="bedtime" value={bedtime} onChange={e => setBedtime(e.target.value)} required className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"/>
                            </div>
                            <div>
                                <label htmlFor="wake_up_time" className="block text-sm font-medium text-brand-text-secondary mb-1">Aufstehzeit</label>
                                <input type="time" id="wake_up_time" value={wakeUpTime} onChange={e => setWakeUpTime(e.target.value)} required className="w-full bg-brand-primary border border-brand-secondary rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-brand-accent text-brand-text"/>
                            </div>
                        </div>
                    </div>


                    {error && <p className="text-red-400 text-sm text-center bg-red-500/10 p-3 rounded-lg">{error}</p>}

                    <button type="submit" disabled={isLoading || !isFormValid} className="w-full mt-4 bg-brand-accent text-white font-bold py-3 px-4 rounded-lg hover:bg-teal-400 transition-colors disabled:bg-brand-secondary disabled:cursor-not-allowed flex items-center justify-center gap-2 text-lg">
                        {isLoading ? 'Richte ein...' : 'Mein Lern-Abenteuer starten!'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ProfileSetup;
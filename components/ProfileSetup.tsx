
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

-- Erstellt die Tabelle für Lernkarten-Decks
CREATE TABLE IF NOT EXISTS flashcard_decks (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  deck_name TEXT NOT NULL
);

-- Erstellt die Tabelle für einzelne Lernkarten
CREATE TABLE IF NOT EXISTS flashcards (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  deck_id BIGINT NOT NULL REFERENCES flashcard_decks(id) ON DELETE CASCADE,
  feynman_data JSONB -- Spalte für die strukturierten Feynman-Daten
);

-- Erstellt die Tabelle zum Speichern der Probeklausur-Ergebnisse
CREATE TABLE IF NOT EXISTS mock_exam_results (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  topic TEXT NOT NULL,
  score INT NOT NULL,
  total_questions INT NOT NULL,
  evaluation JSONB -- Speichert die detaillierte Auswertung als JSON
);

-- NEU: Erstellt die Tabelle für gespeicherte Wissensblöcke (Aktualisiert)
CREATE TABLE IF NOT EXISTS knowledge_blocks (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  topic TEXT NOT NULL,
  subject TEXT DEFAULT 'Allgemein',
  topic_area TEXT DEFAULT 'Notizen',
  content TEXT NOT NULL,
  source_document TEXT, -- Name des Dokuments, falls vorhanden
  tags TEXT[] -- Für spätere Filterung
);

-- Update falls Tabelle schon existiert (für bestehende Nutzer)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_blocks' AND column_name = 'subject') THEN
        ALTER TABLE knowledge_blocks ADD COLUMN subject TEXT DEFAULT 'Allgemein';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'knowledge_blocks' AND column_name = 'topic_area') THEN
        ALTER TABLE knowledge_blocks ADD COLUMN topic_area TEXT DEFAULT 'Notizen';
    END IF;
END $$;


-- Erstellt den Storage Bucket für die Datei-Uploads.
INSERT INTO storage.buckets (id, name, public)
VALUES ('user_profile_documents', 'user_profile_documents', TRUE)
ON CONFLICT (id) DO NOTHING;

-- SICHERHEITS-RICHTLINIEN (ROW LEVEL SECURITY)
-- Führen Sie diesen Abschnitt nur aus, wenn Sie die Sicherheitseinstellungen zum ersten Mal vornehmen.
ALTER TABLE userprofildocument ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon R/W for userprofildocument" ON userprofildocument;
CREATE POLICY "Public Anon R/W for userprofildocument"
ON userprofildocument FOR ALL USING (TRUE) WITH CHECK (TRUE);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon R/W for profiles" ON profiles;
CREATE POLICY "Public Anon R/W for profiles"
ON profiles FOR ALL USING (TRUE) WITH CHECK (TRUE);

ALTER TABLE flashcard_decks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon R/W for flashcard_decks" ON flashcard_decks;
CREATE POLICY "Public Anon R/W for flashcard_decks"
ON flashcard_decks FOR ALL USING (TRUE) WITH CHECK (TRUE);

ALTER TABLE flashcards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon R/W for flashcards" ON flashcards;
CREATE POLICY "Public Anon R/W for flashcards"
ON flashcards FOR ALL USING (TRUE) WITH CHECK (TRUE);

ALTER TABLE mock_exam_results ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon R/W for mock_exam_results" ON mock_exam_results;
CREATE POLICY "Public Anon R/W for mock_exam_results"
ON mock_exam_results FOR ALL USING (TRUE) WITH CHECK (TRUE);

ALTER TABLE knowledge_blocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Anon R/W for knowledge_blocks" ON knowledge_blocks;
CREATE POLICY "Public Anon R/W for knowledge_blocks"
ON knowledge_blocks FOR ALL USING (TRUE) WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Public Anon R/W for storage bucket" ON storage.objects;
CREATE POLICY "Public Anon R/W for storage bucket"
ON storage.objects FOR ALL
USING (bucket_id = 'user_profile_documents')
WITH CHECK (bucket_id = 'user_profile_documents');
`;

// --- START: Developer Quick Start Configuration ---
// Tragen Sie hier Ihre Supabase-Entwicklungsdaten ein, um den Schnellstart-Button zu nutzen.
const DEV_QUICK_START_CONFIG = {
    SUPABASE_URL: "", // z.B. "https://xxxxxxxxxxxx.supabase.co"
    SUPABASE_ANON_KEY: "", // Ihr anon key
    PROFILE_DATA: {
        name: 'Dev User',
        grade: 'Entwicklungs-Modus',
        subjects: 'React, TypeScript, KI-Engineering',
        goals: 'Die App-Entwicklung beschleunigen',
        worries: 'Daten immer wieder neu eingeben zu müssen',
        bedtime: '23:00',
        wake_up_time: '07:00',
        country: 'DE',
    } as UserProfile
};
// --- END: Developer Quick Start Configuration ---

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

    const handleDevSetupClick = () => {
        const { SUPABASE_URL, SUPABASE_ANON_KEY, PROFILE_DATA } = DEV_QUICK_START_CONFIG;
        
        // Pre-fill all fields. If creds are empty in config, fields will be empty.
        setFormUrl(SUPABASE_URL);
        setFormKey(SUPABASE_ANON_KEY);
        setName(PROFILE_DATA.name);
        setGrade(PROFILE_DATA.grade);
        setSubjects(PROFILE_DATA.subjects);
        setGoals(PROFILE_DATA.goals);
        setWorries(PROFILE_DATA.worries);
        setBedtime(PROFILE_DATA.bedtime);
        setWakeUpTime(PROFILE_DATA.wake_up_time);
        setCountry(PROFILE_DATA.country);

        setError(null); // Clear previous errors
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

                    <div className="flex flex-col sm:flex-row-reverse gap-3">
                         <button type="submit" disabled={isLoading || !isFormValid} className="w-full bg-brand-accent text-white font-bold py-3 px-4 rounded-lg hover:bg-teal-400 transition-colors disabled:bg-brand-secondary disabled:cursor-not-allowed flex items-center justify-center gap-2 text-lg">
                            {isLoading ? 'Richte ein...' : 'Mein Lern-Abenteuer starten!'}
                        </button>
                        <button type="button" onClick={handleDevSetupClick} disabled={isLoading} className="w-full sm:w-auto bg-brand-primary text-brand-text-secondary font-bold py-3 px-4 rounded-lg hover:bg-brand-secondary transition-colors disabled:bg-brand-secondary disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm">
                           ⚡️ Dev Quick Start
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProfileSetup;

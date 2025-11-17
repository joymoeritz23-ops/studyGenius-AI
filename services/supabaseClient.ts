import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// --- HIER IHRE SUPABASE-DATEN EINTRAGEN (FALLS GEWÜNSCHT) ---
// Dies ist eine Alternative zum Formular in der App.
// Lassen Sie diese Felder leer (""), um das UI-Formular zu verwenden.
const PRECONFIGURED_URL = ""; // z.B. "https://xxxxxxxxxxxx.supabase.co"
const PRECONFIGURED_KEY = ""; // Ihr anon key
// -----------------------------------------------------------------


const SUPABASE_URL_KEY = 'supabase_url';
const SUPABASE_ANON_KEY_KEY = 'supabase_anon_key';

export function getSupabaseCredentials(): { url: string | null, key: string | null } {
    if (PRECONFIGURED_URL && PRECONFIGURED_KEY) {
        return { url: PRECONFIGURED_URL, key: PRECONFIGURED_KEY };
    }
    const url = localStorage.getItem(SUPABASE_URL_KEY);
    const key = localStorage.getItem(SUPABASE_ANON_KEY_KEY);
    return { url, key };
}

export function isSupabaseConfigured(): boolean {
    const { url, key } = getSupabaseCredentials();
    return !!(url && key);
}

export function saveSupabaseCredentials(url: string, key: string): void {
    if (!url || !key) {
        throw new Error('Supabase URL und Key dürfen nicht leer sein.');
    }
    try {
        // Basic validation that it's a real URL
        new URL(url);
    } catch {
        throw new Error('Die eingegebene Supabase URL ist ungültig.');
    }
    localStorage.setItem(SUPABASE_URL_KEY, url);
    localStorage.setItem(SUPABASE_ANON_KEY_KEY, key);
}

export function clearSupabaseCredentials() {
    // Do not clear pre-configured credentials
    localStorage.removeItem(SUPABASE_URL_KEY);
    localStorage.removeItem(SUPABASE_ANON_KEY_KEY);
}

// This is the main function services will use.
// It creates a new client instance on every call.
// It will throw a clear, user-friendly error if configuration is missing or invalid.
export function getSupabaseClient(): SupabaseClient {
    const { url, key } = getSupabaseCredentials();

    // 1. Check if credentials exist.
    if (!url || !key) {
        throw new Error("Supabase ist nicht konfiguriert. Bitte geben Sie Ihre Projekt-URL und den Anon-Key in 'Meine Lernmaterialien' ein.");
    }
    
    // 2. Try to create the client.
    try {
        return createClient(url, key);
    } catch (e) {
        console.error("Fehler bei der Erstellung des Supabase-Clients. Die Anmeldedaten sind möglicherweise ungültig:", e);
        // Throw a new error that is more user-friendly.
        throw new Error("Verbindung zu Supabase fehlgeschlagen. Bitte prüfen Sie, ob die eingegebene URL korrekt ist.");
    }
}
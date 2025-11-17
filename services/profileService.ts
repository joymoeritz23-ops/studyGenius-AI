import { getSupabaseClient } from './supabaseClient';
import type { UserProfile } from '../types';

const TABLE_NAME = 'profiles';
// Since there's no user authentication, we'll work with a single profile row.
const SINGLE_PROFILE_ID = 1;

export async function getProfile(): Promise<UserProfile | null> {
    try {
        const supabaseClient = getSupabaseClient();
        const { data, error } = await supabaseClient
            .from(TABLE_NAME)
            .select('*')
            .eq('id', SINGLE_PROFILE_ID)
            .single(); // .single() is important to get one object, not an array

        // PGRST116 = "The result contains 0 rows" which is a valid case (no profile yet)
        if (error && error.code !== 'PGRST116') { 
            console.error('Error fetching profile:', error);
            throw new Error('Fehler beim Abrufen des Profils.');
        }
        
        return data;
    } catch (e) {
        if (e instanceof Error && e.message.includes("Supabase ist nicht konfiguriert")) {
            // This is an expected state before the user has configured Supabase.
            // We return null so the app can show the Supabase config screen.
            return null;
        }
        // Re-throw other errors
        throw e;
    }
}

export async function saveProfile(profile: UserProfile): Promise<UserProfile> {
    const supabaseClient = getSupabaseClient();
    
    const profileToSave = {
        ...profile,
        id: SINGLE_PROFILE_ID, // Ensure we always update the same row
    };

    const { data, error } = await supabaseClient
        .from(TABLE_NAME)
        .upsert(profileToSave, { onConflict: 'id' })
        .select()
        .single();

    if (error) {
        console.error('Error saving profile:', error);
        throw new Error('Fehler beim Speichern des Profils.');
    }

    if (!data) {
        throw new Error('Profil konnte nicht gespeichert werden.');
    }
    
    return data;
}
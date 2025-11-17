import { getSupabaseClient } from './supabaseClient';
import type { Flashcard, FlashcardDeck } from '../types';

// Fetch all flashcard decks with their cards
export async function getFlashcardDecks(): Promise<FlashcardDeck[]> {
    const supabaseClient = getSupabaseClient();
    const { data, error } = await supabaseClient
        .from('flashcard_decks')
        .select(`
            *,
            flashcards (
                id,
                question,
                answer
            )
        `)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching flashcard decks:', error);
        throw new Error('Fehler beim Abrufen der Lernkarten-Decks.');
    }
    return data;
}

// Save a new deck and its associated cards
export async function saveFlashcards(deckName: string, cards: Flashcard[]): Promise<void> {
    const supabaseClient = getSupabaseClient();

    // 1. Insert the new deck and get its ID
    const { data: deckData, error: deckError } = await supabaseClient
        .from('flashcard_decks')
        .insert({ deck_name: deckName })
        .select('id')
        .single();

    if (deckError || !deckData) {
        console.error('Error creating flashcard deck:', deckError);
        throw new Error('Fehler beim Erstellen des neuen Decks.');
    }

    const deckId = deckData.id;

    // 2. Prepare the cards with the new deck_id
    const cardsToInsert = cards.map(card => ({
        ...card,
        deck_id: deckId,
    }));

    // 3. Insert all cards
    const { error: cardsError } = await supabaseClient
        .from('flashcards')
        .insert(cardsToInsert);

    if (cardsError) {
        console.error('Error saving flashcards:', cardsError);
        // Attempt to clean up the created deck if card insertion fails
        await supabaseClient.from('flashcard_decks').delete().eq('id', deckId);
        throw new Error('Fehler beim Speichern der Lernkarten.');
    }
}

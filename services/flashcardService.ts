import { getSupabaseClient } from './supabaseClient';
import type { Flashcard, FlashcardDeck, FeynmanFlashcard } from '../types';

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
                answer,
                feynman_data
            )
        `)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching flashcard decks:', error);
        throw new Error('Fehler beim Abrufen der Lernkarten-Decks.');
    }
    return data as FlashcardDeck[];
}

type CardToSave = Flashcard & { feynman_data?: FeynmanFlashcard | null };

// Save a new deck and its associated cards
export async function saveFlashcards(deckName: string, cards: CardToSave[], feynmanData: FeynmanFlashcard[] | null): Promise<void> {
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
    let cardsToInsert;
    if (feynmanData) {
        // Feynman mode: question is the concept, answer is the test question, feynman_data has the details
        cardsToInsert = cards.map((card, index) => ({
            question: card.question, // The core concept
            answer: feynmanData[index].testQuestion, // The test question as the primary answer
            deck_id: deckId,
            feynman_data: feynmanData[index],
        }));
    } else {
        // Standard mode
        cardsToInsert = cards.map(card => ({
            question: card.question,
            answer: card.answer,
            deck_id: deckId,
            feynman_data: null, // Ensure this is null for standard cards
        }));
    }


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
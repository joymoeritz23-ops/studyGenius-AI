
import { getSupabaseClient } from './supabaseClient';
import type { KnowledgeBlock } from '../types';

const TABLE_NAME = 'knowledge_blocks';

export async function saveKnowledgeBlock(
    topic: string, 
    content: string, 
    sourceDocument?: string, 
    subject: string = 'Allgemein', 
    topicArea: string = 'Notizen'
): Promise<KnowledgeBlock> {
    const supabaseClient = getSupabaseClient();
    
    const block = {
        topic, // Acts as Title
        content,
        source_document: sourceDocument || null,
        tags: sourceDocument ? ['context-aware'] : [],
        subject,
        topic_area: topicArea
    };

    const { data, error } = await supabaseClient
        .from(TABLE_NAME)
        .insert(block)
        .select()
        .single();

    if (error) {
        console.error('Error saving knowledge block:', error);
        throw new Error('Fehler beim Speichern des Wissensblocks.');
    }

    return data;
}

export async function getKnowledgeBlocks(): Promise<KnowledgeBlock[]> {
    const supabaseClient = getSupabaseClient();
    
    const { data, error } = await supabaseClient
        .from(TABLE_NAME)
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching knowledge blocks:', error);
        throw new Error('Fehler beim Laden der Wissensdatenbank.');
    }

    return data;
}

export async function deleteKnowledgeBlock(id: number): Promise<void> {
    const supabaseClient = getSupabaseClient();
    
    const { error } = await supabaseClient
        .from(TABLE_NAME)
        .delete()
        .eq('id', id);

    if (error) {
        throw new Error('Fehler beim Löschen des Wissensblocks.');
    }
}

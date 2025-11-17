import { getSupabaseClient } from './supabaseClient';
import type { Document } from '../types';

const BUCKET_NAME = 'user_profile_documents';

// Fetch all document metadata from the database
export async function getDocuments(): Promise<Document[]> {
    const supabaseClient = getSupabaseClient();
    const { data, error } = await supabaseClient
        .from('userprofildocument')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching documents:', error);
        throw new Error('Fehler beim Abrufen der Dokumente.');
    }
    return data;
}

// Upload a file to Supabase Storage and create a record in the database
export async function uploadDocument(file: File): Promise<void> {
    const supabaseClient = getSupabaseClient();
    const fileName = `${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabaseClient.storage
        .from(BUCKET_NAME)
        .upload(fileName, file);

    if (uploadError) {
        console.error('Error uploading file:', uploadError);
        throw new Error('Fehler beim Hochladen der Datei.');
    }

    const { error: dbError } = await supabaseClient
        .from('userprofildocument')
        .insert({ file_name: file.name, storage_path: fileName });

    if (dbError) {
        console.error('Error creating document record:', dbError);
        // Attempt to clean up orphaned storage object
        await supabaseClient.storage.from(BUCKET_NAME).remove([fileName]);
        throw new Error('Fehler beim Speichern des Dokumentendatensatzes.');
    }
}

// Delete a document from Storage and the database
export async function deleteDocument(document: Document): Promise<void> {
    const supabaseClient = getSupabaseClient();
    const { error: storageError } = await supabaseClient.storage
        .from(BUCKET_NAME)
        .remove([document.storage_path]);
    
    if (storageError) {
        console.error('Error deleting file from storage:', storageError);
        throw new Error('Fehler beim Löschen der Datei aus dem Speicher.');
    }

    const { error: dbError } = await supabaseClient
        .from('userprofildocument')
        .delete()
        .eq('id', document.id);
    
    if (dbError) {
        console.error('Error deleting document record:', dbError);
        throw new Error('Fehler beim Löschen des Dokumentendatensatzes.');
    }
}

// Get the content of a document from storage
export async function getDocumentContent(storagePath: string): Promise<{ blob: Blob }> {
    const supabaseClient = getSupabaseClient();
    const { data, error } = await supabaseClient.storage
        .from(BUCKET_NAME)
        .download(storagePath);

    if (error) {
        console.error('Error downloading document content:', error);
        throw new Error('Fehler beim Herunterladen des Dokumenteninhalts.');
    }

    return { blob: data };
}
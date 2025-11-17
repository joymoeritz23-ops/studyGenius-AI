import { getSupabaseClient } from './supabaseClient';
import type { MockExamResult, ExamEvaluation } from '../types';

const TABLE_NAME = 'mock_exam_results';

export async function saveExamResult(topic: string, score: number, totalQuestions: number, evaluation: ExamEvaluation): Promise<MockExamResult> {
    const supabaseClient = getSupabaseClient();
    
    const resultToSave = {
        topic,
        score,
        total_questions: totalQuestions,
        evaluation, // Store the detailed evaluation as a JSONB object
    };

    const { data, error } = await supabaseClient
        .from(TABLE_NAME)
        .insert(resultToSave)
        .select()
        .single();

    if (error) {
        console.error('Error saving exam result:', error);
        throw new Error('Fehler beim Speichern des Klausurergebnisses.');
    }

    if (!data) {
        throw new Error('Klausurergebnis konnte nicht gespeichert werden.');
    }
    
    return data;
}
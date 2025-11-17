import { GoogleGenAI, Type } from "@google/genai";
import type { LearningModule } from "../types";
import { GENIUS_PERSONA_INSTRUCTION } from './persona';

export async function generateResponse(prompt: string, context?: string): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const contextPrompt = context
        ? `Nutze das folgende Dokument als primären Kontext, um die Frage des Nutzers zu beantworten. Wenn die Frage nichts mit dem Dokument zu tun hat, beantworte sie normal basierend auf deinem Allgemeinwissen.\n\n--- DOKUMENTEN-KONTEXT ---\n${context}\n--- ENDE DOKUMENTEN-KONTEXT ---\n\n`
        : '';

    const fullPrompt = `${GENIUS_PERSONA_INSTRUCTION}\n\n${contextPrompt}User Question: ${prompt}`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error generating response from Gemini:", error);
        throw new Error("Failed to get a response from the AI. Please try again.");
    }
}


export async function generateFlashcards(topic: string): Promise<{ cards: { question: string; answer: string }[] }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const prompt = `${GENIUS_PERSONA_INSTRUCTION}\n\nDeine aktuelle Aufgabe ist es, Karteikarten als JSON-Objekt zu generieren. Behalte deine hilfreiche und ermutigende Persönlichkeit im Inhalt der Karten bei.\n\nErstelle ein Set von 5 Karteikarten zum Thema "${topic}". Jede Karte sollte eine prägnante Frage und eine klare Antwort haben.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        cards: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    question: {
                                        type: Type.STRING,
                                        description: "The question for the flashcard."
                                    },
                                    answer: {
                                        type: Type.STRING,
                                        description: "The answer to the flashcard question."
                                    }
                                },
                                required: ["question", "answer"]
                            }
                        }
                    },
                    required: ["cards"]
                }
            }
        });

        const jsonString = response.text.trim();
        return JSON.parse(jsonString) as { cards: { question: string; answer: string }[] };

    } catch (error) {
        console.error("Error generating flashcards from Gemini:", error);
        throw new Error("Failed to generate flashcards from the AI. Please try again.");
    }
}

export async function generateStudyPlan(goal: string, timeframe: string): Promise<{ plan: { day: string; activities: string[] }[] }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const prompt = `${GENIUS_PERSONA_INSTRUCTION}\n\nDeine aktuelle Aufgabe ist es, einen Lernplan als JSON-Objekt zu generieren. Formuliere die Aktivitäten ermutigend und klar, um deine Persönlichkeit widerzuspiegeln.\n\nErstelle einen detaillierten, tageweisen Lernplan für einen Studenten.
Ziel: ${goal}
Zeitrahmen: ${timeframe}

Strukturiere den Plan mit täglichen Aktivitäten. Die Ausgabe muss ein JSON-Objekt sein.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        plan: {
                            type: Type.ARRAY,
                            description: "The list of days in the study plan.",
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    day: {
                                        type: Type.STRING,
                                        description: "The day or date for the activities, e.g., 'Woche 1: Montag'."
                                    },
                                    activities: {
                                        type: Type.ARRAY,
                                        description: "A list of study activities for that day.",
                                        items: {
                                            type: Type.STRING
                                        }
                                    }
                                },
                                required: ["day", "activities"]
                            }
                        }
                    },
                    required: ["plan"]
                }
            }
        });

        const jsonString = response.text.trim();
        return JSON.parse(jsonString);

    } catch (error) {
        console.error("Error generating study plan from Gemini:", error);
        throw new Error("Failed to generate study plan from the AI. Please try again.");
    }
}

export async function generateLearningModule(topic: string): Promise<LearningModule> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const prompt = `${GENIUS_PERSONA_INSTRUCTION}\n\nDeine aktuelle Aufgabe ist es, ein Lernmodul als JSON-Objekt zu generieren. Schreibe die Einleitung, die Kapitelinhalte und die Zusammenfassung in deinem ermutigenden, klaren und wissenschaftlich fundierten Persönlichkeitsstil.\n\nErstelle ein strukturiertes Lernmodul für einen Studenten zum Thema "${topic}".
Das Modul sollte eine Einleitung, mehrere Kapitel mit detailliertem Inhalt (im Markdown-Format) und 1-2 Testfragen pro Kapitel zur Überprüfung des Verständnisses enthalten.
Die Ausgabe muss ein einziges JSON-Objekt sein.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        topic: { type: Type.STRING },
                        introduction: { type: Type.STRING },
                        chapters: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    title: { type: Type.STRING },
                                    content: { type: Type.STRING, description: "Detailed content for the chapter in Markdown format." },
                                    testQuestions: {
                                        type: Type.ARRAY,
                                        items: {
                                            type: Type.OBJECT,
                                            properties: {
                                                question: { type: Type.STRING }
                                            },
                                            required: ["question"]
                                        }
                                    }
                                },
                                required: ["title", "content", "testQuestions"]
                            }
                        },
                        summary: { type: Type.STRING }
                    },
                    required: ["topic", "introduction", "chapters", "summary"]
                }
            }
        });

        const jsonString = response.text.trim();
        return JSON.parse(jsonString) as LearningModule;

    } catch (error) {
        console.error("Error generating learning module from Gemini:", error);
        throw new Error("Failed to generate learning module from the AI. Please try again.");
    }
}

export async function generateLearningInsights(stats: { weeklyHours: number[], topicFocus: { topic: string, percentage: number }[] }): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const prompt = `${GENIUS_PERSONA_INSTRUCTION}\n\nBasierend auf den folgenden Lernstatistiken für einen Studenten namens Alex, gib einen kurzen, aufschlussreichen und motivierenden Kommentar in deinem definierten Persönlichkeitsstil ab.
Konzentriere dich auf ein bis zwei wichtige Erkenntnisse. Halte es kurz (2-3 Sätze). Die Antwort muss auf Deutsch sein.

Statistiken:
- Lernstunden diese Woche (Mo-So): ${stats.weeklyHours.join(', ')} Stunden.
- Themenfokus: ${stats.topicFocus.map(t => `${t.topic} (${t.percentage}%)`).join(', ')}.

Generiere jetzt den Einblick:`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error generating learning insights from Gemini:", error);
        throw new Error("Failed to get a response from the AI for insights. Please try again.");
    }
}

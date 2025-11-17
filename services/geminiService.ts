import { GoogleGenAI, Type, Part } from "@google/genai";
import type { LearningModule, HealthTrigger, DocumentContext, UserProfile } from "../types";
import { createPersonaInstruction } from './persona';

export async function generateResponse(prompt: string, profile: UserProfile, context?: DocumentContext | null): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const model = 'gemini-2.5-flash';
    const parts: Part[] = [];

    if (context?.mimeType.startsWith('image/') && context.base64Data) {
        parts.push({
            inlineData: {
                mimeType: context.mimeType,
                data: context.base64Data,
            },
        });
    }

    let textPrompt = '';
    if (context) {
        if (context.mimeType.startsWith('image/')) {
            textPrompt += `Beziehe dich auf das mitgelieferte Bild (Dateiname: "${context.name}"), um die Frage des Nutzers zu beantworten.\n\n`;
        } else {
            textPrompt += `**HÖCHSTE PRIORITÄT: DOKUMENTENKONTEXT NUTZEN!**
Du MUSST zuerst das folgende Dokument prüfen, bevor du antwortest. Wenn das Dokument relevante Informationen zur Nutzerfrage enthält, BASIERE deine Antwort darauf und beginne explizit mit "Laut dem Dokument '${context.name}'...". Zitiere relevante Passagen. Nur wenn das Dokument absolut keine Relevanz hat, darfst du auf dein Allgemeinwissen zurückgreifen, aber erwähne kurz, dass das Dokument hierfür keine spezifischen Informationen enthielt.

--- DOKUMENTEN-KONTEXT: ${context.name} ---
${context.content}
--- ENDE DOKUMENTEN-KONTEXT ---

`;
        }
    }
    textPrompt += `User Question: ${prompt}`;
    parts.push({ text: textPrompt });

    const systemInstruction = createPersonaInstruction(profile);

    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: { parts: parts },
            config: {
                systemInstruction: systemInstruction,
            }
        });
        return response.text;
    } catch (error) {
        console.error("Error generating response from Gemini:", error);
        throw new Error("Failed to get a response from the AI. Please try again.");
    }
}


export async function generateFlashcards(topic: string, profile: UserProfile): Promise<{ cards: { question: string; answer: string }[] }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);
    
    const prompt = `Deine aktuelle Aufgabe ist es, Karteikarten als JSON-Objekt zu generieren. Behalte deine hilfreiche und ermutigende Persönlichkeit im Inhalt der Karten bei.\n\nErstelle ein Set von 5 Karteikarten zum Thema "${topic}". Jede Karte sollte eine prägnante Frage und eine klare Antwort haben.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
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

export async function generateStudyPlan(goal: string, timeframe: string, profile: UserProfile): Promise<{ plan: { day: string; activities: string[] }[] }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);
    
    const prompt = `Deine aktuelle Aufgabe ist es, einen Lernplan als JSON-Objekt zu generieren. Formuliere die Aktivitäten ermutigend und klar, um deine Persönlichkeit widerzuspiegeln.\n\nErstelle einen detaillierten, tageweisen Lernplan für einen Studenten.
Ziel: ${goal}
Zeitrahmen: ${timeframe}

Strukturiere den Plan mit täglichen Aktivitäten. Die Ausgabe muss ein JSON-Objekt sein.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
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

export async function generateLearningModule(topic: string, profile: UserProfile): Promise<LearningModule> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);
    
    const prompt = `Deine aktuelle Aufgabe ist es, ein Lernmodul als JSON-Objekt zu generieren. Schreibe die Einleitung, die Kapitelinhalte und die Zusammenfassung in deinem ermutigenden, klaren und wissenschaftlich fundierten Persönlichkeitsstil.\n\nErstelle ein strukturiertes Lernmodul für einen Studenten zum Thema "${topic}".
Das Modul sollte eine Einleitung, mehrere Kapitel mit detailliertem Inhalt (im Markdown-Format) und 1-2 Testfragen pro Kapitel zur Überprüfung des Verständnisses enthalten.
Die Ausgabe muss ein einziges JSON-Objekt sein.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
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

export async function generateLearningInsights(stats: { weeklyHours: number[], topicFocus: { topic: string, percentage: number }[] }, profile: UserProfile): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);
    
    const prompt = `Basierend auf den folgenden Lernstatistiken für ${profile.name}, gib einen kurzen, aufschlussreichen und motivierenden Kommentar in deinem definierten Persönlichkeitsstil ab.
Konzentriere dich auf ein bis zwei wichtige Erkenntnisse. Halte es kurz (2-3 Sätze). Die Antwort muss auf Deutsch sein.

Statistiken:
- Lernstunden diese Woche (Mo-So): ${stats.weeklyHours.join(', ')} Stunden.
- Themenfokus: ${stats.topicFocus.map(t => `${t.topic} (${t.percentage}%)`).join(', ')}.

Generiere jetzt den Einblick:`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
            }
        });
        return response.text;
    } catch (error) {
        console.error("Error generating learning insights from Gemini:", error);
        throw new Error("Failed to get a response from the AI for insights. Please try again.");
    }
}

export async function generateHealthTip(trigger: HealthTrigger, profile: UserProfile, context?: DocumentContext | null): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);
    const contextContent = context ? context.content : undefined;

    const contextInstruction = contextContent
        ? `Nutze das folgende Dokument als primären Kontext, um den Tipp zu formulieren. Wenn das Dokument keine relevanten Informationen enthält (z.B. über Dehnübungen, mentale Gesundheit, Pausentechniken), ignoriere es und nutze dein Allgemeinwissen.\n\n--- DOKUMENTEN-KONTEXT ---\n${contextContent}\n--- ENDE DOKUMENTEN-KONTEXT ---\n\n`
        : '';

    const triggerInstruction = trigger === 'TIMER_BREAK'
        ? `Der Nutzer, ${profile.name}, hat gerade eine konzentrierte Lerneinheit beendet. Gib einen kurzen, umsetzbaren Tipp für eine gesunde und effektive Pause. Beziehe dich dabei, wenn passend, auf seine Sorgen (z.B. bei Stress -> Achtsamkeit) oder seine Schlafgewohnheiten.`
        : `Gib einen allgemeinen, aber nützlichen Tipp zum Thema Gesundheit, Wohlbefinden oder Stressmanagement für Studierende. Personalisiere den Tipp für ${profile.name}, indem du seine Ziele, Sorgen oder Gewohnheiten berücksichtigst.`;

    const fullPrompt = `${contextInstruction}**Deine Aufgabe:**\n${triggerInstruction}\n\nHalte den Tipp kurz, positiv und direkt umsetzbar (1-3 Sätze).`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
            config: {
                systemInstruction: systemInstruction,
            }
        });
        return response.text;
    } catch (error) {
        console.error("Error generating health tip from Gemini:", error);
        throw new Error("Failed to get a health tip from the AI. Please try again.");
    }
}
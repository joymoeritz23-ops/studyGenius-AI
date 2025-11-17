import { GoogleGenAI, Type } from "@google/genai";

export async function generateResponse(prompt: string, context?: string): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    let fullPrompt: string;

    if (context) {
        fullPrompt = `You are GENIUS, a helpful and motivating AI learning coach.
Based on the provided document, answer the user's question in a clear and concise way, using markdown for formatting if appropriate.
If the document is not relevant to the question, state that you couldn't find the answer in the provided material, but still try to answer the question based on your general knowledge.

--- DOCUMENT START ---
${context}
--- DOCUMENT END ---

User Question: ${prompt}`;
    } else {
        fullPrompt = `You are GENIUS, a helpful and motivating AI learning coach. Answer the user's question in a helpful and encouraging tone, using markdown for formatting if appropriate.

User Question: ${prompt}`;
    }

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
    
    const prompt = `Create a set of 5 flashcards for the topic "${topic}". Each card should have a concise question and a clear answer.`;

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
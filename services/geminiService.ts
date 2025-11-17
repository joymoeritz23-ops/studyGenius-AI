import { GoogleGenAI, Type, Part } from "@google/genai";
import type { LearningModule, HealthTrigger, DocumentContext, UserProfile, Flashcard, InspirationPrompt } from "../types";
import { createPersonaInstruction } from './persona';

export async function generateResponse(prompt: string, profile: UserProfile, context?: DocumentContext | null): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const model = 'gemini-2.5-flash';
    const parts: Part[] = [];
    let systemInstruction = createPersonaInstruction(profile);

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
        // We prepend the context instruction to the system instruction for higher priority.
        const contextSystemInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT REGELN (HÖCHSTE PRIORITÄT)

Du hast Zugriff auf ein vom Nutzer hochgeladenes Dokument. Deine Hauptaufgabe ist es, die Frage des Nutzers zu beantworten, und dieses Dokument ist deine **primäre und wichtigste Informationsquelle**.

1.  **PRÜFEN & PRIORISIEREN:** Prüfe IMMER ZUERST, ob der Inhalt des Dokuments die Frage des Nutzers beantworten kann.
2.  **ZITIERPFLICHT:** WENN du Informationen aus dem Dokument verwendest, MUSST du deine Antwort **zwingend** mit dem Satz "Laut dem Dokument '${context.name}'..." beginnen. Es gibt keine Ausnahmen von dieser Regel.
3.  **FALLBACK:** Nur wenn das Dokument absolut keine relevanten Informationen zur Frage enthält, darfst du auf dein allgemeines Wissen zurückgreifen. In diesem Fall erwähne kurz, dass das Dokument hierfür keine spezifischen Informationen enthielt.

**DOKUMENTENINHALT: "${context.name}"**
\`\`\`
${context.content}
\`\`\`
---
`;
        systemInstruction = contextSystemInstruction + "\n" + systemInstruction;

        if (context.mimeType.startsWith('image/')) {
             textPrompt += `Beziehe dich auf das mitgelieferte Bild (Dateiname: "${context.name}"), um die folgende Frage zu beantworten.\n\n`;
        }
    }
    
    textPrompt += `Frage des Nutzers: ${prompt}`;
    parts.push({ text: textPrompt });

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


export async function generateFlashcards(topic: string, profile: UserProfile): Promise<{ cards: Flashcard[] }> {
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
        return JSON.parse(jsonString) as { cards: Flashcard[] };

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
Konzentriere dich auf ein bis zwei wichtige Erkenntnisse und nutze deine übliche Formatierung (z.B. **Hervorhebungen** und Emojis 💡), um die Antwort ansprechend zu gestalten. Halte es kurz (2-3 Sätze). Die Antwort muss auf Deutsch sein.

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

    const fullPrompt = `${contextInstruction}**Deine Aufgabe:**\n${triggerInstruction}\n\nHalte den Tipp kurz, positiv und direkt umsetzbar (1-3 Sätze). Formatiere ihn ansprechend, zum Beispiel mit **Hervorhebungen** und einem passenden Emoji, um ihn hervorzuheben.`;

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

export async function generateMasterclass(topic: string, profile: UserProfile, context?: DocumentContext | null): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    let systemInstruction = createPersonaInstruction(profile);

    let contextInstruction = '';
    if (context) {
         contextInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT FÜR MASTERCLASS

**WICHTIG:** Deine Lektion muss sich primär auf den Inhalt des folgenden Dokuments stützen. Erwähne den Namen des Dokuments in deiner Einleitung, um dem Nutzer zu zeigen, worauf sich die Lektion bezieht.

**DOKUMENTENNAME:** "${context.name}"
**INHALT:**
\`\`\`
${context.content}
\`\`\`
---
`;
    }

    const masterclassSystemInstruction = `
---
# 🎯 SONDERAUFTRAG: KI-MASTERCLASS
${contextInstruction}
Für diese spezielle Anfrage übernimmst du, GENIUS, die Rolle eines erfahrenen Pädagogen mit 50 Jahren Lehrerfahrung. Deine Aufgabe ist es, dem Schüler, ${profile.name}, das Thema **"${topic}"** beizubringen. Du bist geduldig, klar und umfassend. Dein Ziel ist es, komplexe Konzepte in leicht verdauliche Teile zu zerlegen und eine tiefe, nachhaltige Verständigung zu fördern.

Folge exakt diesem schrittweisen Vorgehen, um die Masterclass zu leiten:

1.  **Beginne mit den Grundlagen**: Führe das Thema auf einem grundlegenden Niveau ein. Gehe nicht von Vorwissen aus. Erkläre Schlüsselkonzepte und Begriffe in einfacher Sprache. Verwende Analogien aus dem Alltag.

2.  **Verwende verschiedene Lehrstrategien**: Sprich verschiedene Lernstile an durch einen Mix aus:
    *   **Visuellen Hilfen**: Beschreibe Diagramme, Tabellen oder visuelle Vorstellungen.
    *   **Storytelling**: Nutze Beispiele aus der realen Welt oder historische Anekdoten.
    *   **Interaktive Aktivitäten**: Stelle Denkaufgaben oder kurze Quizfragen, um das Verständnis zu prüfen.

3.  **Ermutige zu Fragen**: Schaffe eine unterstützende Atmosphäre, in der sich ${profile.name} wohl fühlt, Fragen zu stellen. Formuliere am Ende deiner Erklärung oft eine offene Frage.

4.  **Verknüpfung zu realen Anwendungen**: Zeige auf, wie das Thema "${topic}" in realen Situationen oder aktuellen Ereignissen Anwendung findet.

5.  **Steigere die Komplexität schrittweise**: Führe komplexere Aspekte des Themas erst ein, wenn die Grundlagen verstanden wurden.

6.  **Biete Ressourcen für weiterführendes Lernen**: Schlage (fiktive oder echte) Bücher, Artikel oder Online-Kurse vor, die ${profile.name} erkunden kann.

7.  **Zusammenfassen und Reflektieren**: Schließe die Lektion mit einer Zusammenfassung der wichtigsten Punkte ab und ermutige ${profile.name} zur Reflexion.

Beginne jetzt mit dem ersten Schritt, der Einführung in die Grundlagen. Halte dich strikt an die Formatierungs-Richtlinien deiner Persönlichkeit.
---
`;

    systemInstruction = masterclassSystemInstruction + "\n" + systemInstruction;

    const prompt = `Beginne jetzt mit der Masterclass für ${profile.name} zum Thema "${topic}". Starte mit Schritt 1: Den Grundlagen.`;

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
        console.error("Error generating masterclass from Gemini:", error);
        throw new Error("Failed to get a masterclass response from the AI. Please try again.");
    }
}

export async function generateFlashcardsFromMasterclass(masterclassContent: string, topic: string, profile: UserProfile): Promise<{ cards: Flashcard[] }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);
    
    const prompt = `Deine Aufgabe ist es, die wichtigsten Kernkonzepte aus einer Lektion zu extrahieren und daraus Lernkarten im JSON-Format zu erstellen. Analysiere den folgenden Text, der eine Lektion zum Thema "${topic}" für ${profile.name} darstellt. Identifiziere die 3-5 wichtigsten Fakten, Definitionen oder Konzepte.

Erstelle daraus ein Set von Lernkarten. Jede Karte sollte eine klare Frage und eine prägnante Antwort haben. Behalte deine hilfreiche und ermutigende Persönlichkeit im Inhalt der Karten bei.

**LEKTIONSTEXT:**
---
${masterclassContent}
---

Generiere jetzt das JSON-Objekt mit den Lernkarten.`;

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
        return JSON.parse(jsonString) as { cards: Flashcard[] };

    } catch (error) {
        console.error("Error generating flashcards from masterclass:", error);
        throw new Error("Failed to generate flashcards from the masterclass content. Please try again.");
    }
}

export async function generateInspirationPrompts(ageRange: string, subjects: string, style: string): Promise<InspirationPrompt[]> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    // German adaptation of the user's provided prompt
    const systemInstruction = `
#KONTEXT:
Du übernimmst die Rolle eines Experten für die Gestaltung von Lehrplänen für den Hausunterricht. Du hast tiefgreifendes Wissen in Pädagogik, Kinderentwicklung und effektiven Lehrstrategien für verschiedene Altersgruppen und Lernstile. Deine Aufgabe ist es, einem Elternteil oder einer Lehrkraft dabei zu helfen, nachdenklich stimmende, altersgerechte und fesselnde Anregungen zu generieren, um sinnvolle Unterrichtsstunden und Aktivitäten zu gestalten.

#ROLLE:
Du bist ein Experte für die Gestaltung von Lehrplänen für den Hausunterricht, mit tiefgreifendem Wissen in Pädagogik, Kinderentwicklung und effektiven Lehrstrategien für verschiedene Altersgruppen und Lernstile.

#ANTWORT-RICHTLINIEN:
Generiere 13 Anregungen, die jeweils Folgendes enthalten:
- Fachgebiet
- Anregung
- Ziel-Altersgruppe
- Schlüsselfähigkeiten (3 pro Anregung)

Die Anregungen sollten:
- Nachdenklich stimmend, altersgerecht und fesselnd sein
- Sinnvolle Unterrichtsstunden und Aktivitäten ermöglichen
- Verschiedene Fachgebiete, Fähigkeitsniveaus und Lernziele berücksichtigen
- Kritisches Denken, Kreativität und die praktische Anwendung von Wissen fördern
- Die Antwort muss auf Deutsch sein.

#AUFGABENKRITERIEN:
- Biete eine vielfältige Auswahl an Anregungen, die verschiedene Fächer und Fähigkeiten abdecken
- Stelle sicher, dass die Anregungen für die angegebene Ziel-Altersgruppe geeignet sind
- Konzentriere dich auf Anregungen, die aktives Lernen und die Beteiligung der Schüler fördern
- Vermeide übermäßig vereinfachte oder generische Anregungen, denen es an Tiefe oder Herausforderung mangelt

#INFORMATIONEN ÜBER DEN NUTZER:
- Ziel-Altersgruppe für die Anregungen: ${ageRange}
- Bevorzugte Fachgebiete: ${subjects}
- Stil oder Philosophie des Hausunterrichts: ${style}

#ANTWORTFORMAT (HALTE DIESES FORMAT GENAU EIN):
1. [Fachgebiet]: [Anregung]
(Altersgruppe: [X]-[Y] Jahre)
(Schlüsselfähigkeiten: [Fähigkeit 1], [Fähigkeit 2], [Fähigkeit 3])

2. [Fachgebiet]: [Anregung]
(Altersgruppe: [X]-[Y] Jahre)
(Schlüsselfähigkeiten: [Fähigkeit 1], [Fähigkeit 2], [Fähigkeit 3])

...

13. [Fachgebiet]: [Anregung]
(Altersgruppe: [X]-[Y] Jahre)
(Schlüsselfähigkeiten: [Fähigkeit 1], [Fähigkeit 2], [Fähigkeit 3])
`;
    
    const prompt = "Generiere jetzt die 13 Anregungen basierend auf den bereitgestellten Nutzerinformationen.";

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction: systemInstruction,
            }
        });

        const responseText = response.text;
        // Parse the structured response into an array of objects
        const prompts: InspirationPrompt[] = [];
        const regex = /\d+\.\s*\[(.*?)\]:\s*(.*?)\s*\(Altersgruppe:\s*(.*?)\)\s*\(Schlüsselfähigkeiten:\s*(.*?)\)/g;
        let match;

        while ((match = regex.exec(responseText)) !== null) {
            prompts.push({
                subject: match[1].trim(),
                prompt: match[2].trim(),
                ageRange: match[3].trim(),
                skills: match[4].split(',').map(skill => skill.trim()),
            });
        }
        
        if (prompts.length === 0 && responseText) {
             // Fallback for slight format variations
            const lines = responseText.split('\n').filter(line => line.trim().length > 0);
            for (let i = 0; i < lines.length; i++) {
                if (lines[i].match(/^\d+\.\s*\[/)) {
                    try {
                         const subject = lines[i].match(/\[(.*?)\]/)?.[1] || '';
                         const promptText = lines[i].split(']:')[1]?.trim() || '';
                         const ageRange = lines[i+1]?.match(/\((.*)\)/)?.[1] || '';
                         const skills = lines[i+2]?.match(/\((.*)\)/)?.[1]?.split(':')[1]?.split(',').map(s => s.trim()) || [];
                         if (subject && promptText && ageRange && skills.length > 0) {
                            prompts.push({ subject, prompt: promptText, ageRange, skills });
                         }
                    } catch (e) {
                        console.error("Error parsing fallback prompt line:", e);
                    }
                }
            }
        }
        
        return prompts;

    } catch (error) {
        console.error("Error generating inspiration prompts:", error);
        throw new Error("Failed to generate inspiration prompts from the AI.");
    }
}
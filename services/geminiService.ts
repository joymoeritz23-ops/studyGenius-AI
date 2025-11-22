
import { GoogleGenAI, Type, Part } from "@google/genai";
import type { HealthTrigger, DocumentContext, UserProfile, Flashcard, InspirationPrompt, MockExamQuestion, UserAnswer, ExamEvaluation, FeynmanFlashcard, FollowUpSuggestion, LearningQuest, Mnemonic } from "../types";
import { createPersonaInstruction } from './persona';

export async function generateResponse(prompt: string, profile: UserProfile, context?: DocumentContext | null, isExpertMode: boolean = false): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const model = 'gemini-2.5-flash';
    const parts: Part[] = [];
    let systemInstruction = createPersonaInstruction(profile);
    
    if (isExpertMode) {
        systemInstruction += `
\n\n
---
🚨 **EXPERTEM-MODUS AKTIVIERT** 🚨

Du befindest dich jetzt im EXPERTEN-MODUS.
Ändere deinen Kommunikationsstil drastisch:
1.  **Akademische Strenge:** Verwende präzise Fachterminologie. Definiere Begriffe exakt.
2.  **Tiefe vor Breite:** Gehe tief in die Details, Nuancen und Ausnahmen ein. Vereinfache NICHT, es sei denn, es dient der Klarheit komplexer Zusammenhänge.
3.  **Struktur:** Antworte hochstrukturiert (These, Begründung, Belege, Schlussfolgerung).
4.  **Anspruch:** Behandle den Nutzer wie einen fortgeschrittenen Studenten oder Kollegen. Fordere intellektuell heraus.
---
`;
    }

    let textPrompt = '';

    if (context?.base64Data) {
        parts.push({
            inlineData: {
                mimeType: context.mimeType,
                data: context.base64Data,
            },
        });

        const contextSystemInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT (HÖCHSTE PRIORITÄT - RAG MODE)

Du hast Zugriff auf eine Datei namens "${context.name}". Dies ist deine **einzige Quelle der Wahrheit** für die folgende Antwort.

**REGELN FÜR DIE DOKUMENTEN-ANALYSE:**
1.  **Exklusivität:** Nutze NUR Informationen aus diesem Dokument. Wenn die Antwort nicht im Dokument steht, sage: "Das steht nicht im Dokument." Fantasiere nichts dazu.
2.  **Präzision:** Sei extrem genau bei Daten, Zahlen (z.B. Oxidationszahlen) und Definitionen.
3.  **Zitat:** Beginne deine Antwort mit: "Basierend auf '${context.name}'...".
---
`;
        systemInstruction = contextSystemInstruction + "\n" + systemInstruction;
        textPrompt += `Analysiere das angehängte Dokument ("${context.name}") gründlich, um die folgende Frage zu beantworten.\n\n`;

    } else if (context) {
        const contextSystemInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT (HÖCHSTE PRIORITÄT - RAG MODE)

Du hast Zugriff auf ein Dokument. Dies ist deine **einzige Quelle der Wahrheit**.

1.  **PRÜFEN & PRIORISIEREN:** Prüfe IMMER ZUERST, ob der Inhalt des Dokuments die Frage des Nutzers beantworten kann.
2.  **ZITIERPFLICHT:** WENN du Informationen aus dem Dokument verwendest, MUSST du deine Antwort **zwingend** mit dem Satz "Laut dem Dokument '${context.name}'..." beginnen.
3.  **KEIN HALLUZINIEREN:** Erfinde keine Fakten, die nicht im Text stehen.

**DOKUMENTENINHALT: "${context.name}"**
\`\`\`
${context.content}
\`\`\`
---
`;
        systemInstruction = contextSystemInstruction + "\n" + systemInstruction;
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
    const parts: Part[] = [];

    let contextInstruction = '';
    if (context?.base64Data) {
        parts.push({
            inlineData: {
                mimeType: context.mimeType,
                data: context.base64Data,
            },
        });
         contextInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT FÜR MASTERCLASS

**WICHTIG:** Deine Lektion muss sich primär auf den Inhalt des angehängten Dokuments ("${context.name}") stützen. Erwähne den Namen des Dokuments in deiner Einleitung.
---
`;
    } else if (context) {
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

7.  **Zusammenfassen und Reflektieren**: Schließe die Lektion mit einer Zusammenfassung der wichtigsten Punkte ab und ermutige ${profile.name} zur Reflektion.

Beginne jetzt mit dem ersten Schritt, der Einführung in die Grundlagen. Halte dich strikt an die Formatierungs-Richtlinien deiner Persönlichkeit.
---
`;

    systemInstruction = masterclassSystemInstruction + "\n" + systemInstruction;

    const prompt = `Beginne jetzt mit der Masterclass für ${profile.name} zum Thema "${topic}". Starte mit Schritt 1: Den Grundlagen.`;
    parts.push({ text: prompt });

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: parts },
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

export async function generateInspirationPrompts(ageRange: string, subjects: string, style: string, context?: DocumentContext | null): Promise<InspirationPrompt[]> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    // German adaptation of the user's provided prompt
    let systemInstruction = `
#KONTEXT:
Du übernimmst die Rolle eines Experten für die Gestaltung von Lehrplänen für den Hausunterricht. Du hast tiefgreifendes Wissen in Pädagogik, Kinderentwicklung und effektiven Lehrstrategien für verschiedene Altersgruppen und Lernstile. Deine Aufgabe ist es, einem Elternteil oder einer Lehrkraft dabei zu helfen, nachdenklich stimmende, altersgerechte und fesselnde Anregungen zu generieren, um sinnvolle Unterrichtsstunden und Aktivitäten zu gestalten.

#ROLLE:
Du bist ein Experte für die Gestaltung von Lehrplänen für den Hausunterricht, mit tiefgreifendem Wissen in Pädagogik, Kinderentwicklung und effektiven Lehrstrategien für verschiedene Altersgruppen und Lernstile.

#ANTWORT-RICHTLINIEN:
Generiere 13 Anregungen als JSON-Objekt.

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
`;
    
    let prompt = "Generiere jetzt die 13 Anregungen als JSON-Objekt basierend auf den bereitgestellten Nutzerinformationen.";
    const parts: Part[] = [];

    if (context) {
        systemInstruction += `
---
# 📜 DOKUMENTEN-KONTEXT (HÖCHSTE PRIORITÄT)

**WICHTIG:** Deine generierten Lern-Ideen müssen sich **primär und direkt** auf den Inhalt des vom Nutzer hochgeladenen Dokuments stützen. Ignoriere die Felder für Altersgruppe, Fächer und Lernstil und leite alle relevanten Informationen aus dem Dokument ab.

**DOKUMENTENNAME:** "${context.name}"
`;
        if (context.mimeType.startsWith('image/') && context.base64Data) {
            parts.push({
                inlineData: {
                    mimeType: context.mimeType,
                    data: context.base64Data,
                },
            });
            systemInstruction += `\nDas Dokument ist ein Bild. Analysiere das Bild und erstelle Lern-Ideen basierend auf dem, was du siehst.`;
        } else {
            systemInstruction += `
**INHALT:**
\`\`\`
${context.content}
\`\`\`
`;
        }
        systemInstruction += `---`;
        prompt = `Generiere jetzt 13 Lern-Ideen als JSON-Objekt, die sich ausschließlich auf das bereitgestellte Dokument "${context.name}" beziehen.`
    } else {
        systemInstruction += `
#INFORMATIONEN ÜBER DEN NUTZER:
- Ziel-Altersgruppe für die Anregungen: ${ageRange}
- Bevorzugte Fachgebiete: ${subjects}
- Stil oder Philosophie des Hausunterrichts: ${style}
`;
    }
    
    parts.push({ text: prompt });

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: parts },
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        prompts: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    subject: { type: Type.STRING, description: "Das Fachgebiet" },
                                    prompt: { type: Type.STRING, description: "Die konkrete Anregung oder Projektaufgabe." },
                                    ageRange: { type: Type.STRING, description: "Die Ziel-Altersgruppe, z.B. '14-16 Jahre'." },
                                    skills: {
                                        type: Type.ARRAY,
                                        description: "Drei Schlüsselfähigkeiten, die gefördert werden.",
                                        items: { type: Type.STRING }
                                    }
                                },
                                required: ["subject", "prompt", "ageRange", "skills"]
                            }
                        }
                    },
                    required: ["prompts"]
                }
            }
        });

        const jsonString = response.text.trim();
        const result = JSON.parse(jsonString) as { prompts: Omit<InspirationPrompt, 'id'>[] };
        
        // Add a unique ID to each prompt for React keys
        return result.prompts.map(p => ({...p, id: crypto.randomUUID() }));

    } catch (error) {
        console.error("Error generating inspiration prompts:", error);
        throw new Error("Failed to generate inspiration prompts from the AI.");
    }
}

export async function generateMockExam(topic: string, profile: UserProfile, context?: DocumentContext | null): Promise<{ questions: MockExamQuestion[] }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const parts: Part[] = [];
    let systemInstruction = createPersonaInstruction(profile);
    let prompt = `
# AUFGABE: PROBEKLAUSUR ERSTELLEN

Deine Aufgabe ist es, eine Probeklausur zum Thema **"${topic}"** für ${profile.name} zu erstellen. Die Klausur soll das Wissen umfassend prüfen. Halte dich exakt an die folgenden Anweisungen:

1.  **Anzahl der Fragen:** Erstelle genau **5 Fragen**.
2.  **Fragetypen:** Mische die Fragetypen. Erstelle eine Kombination aus:
    *   **Multiple-Choice-Fragen** (\`multiple-choice\`): Diese sollten eine klare Frage und 4 Antwortmöglichkeiten haben, von denen nur eine korrekt ist.
    *   **Offene Fragen** (\`open-ended\`): Diese erfordern eine Antwort in eigenen Worten.
3.  **Schwierigkeitsgrad:** Die Fragen sollten dem Niveau von ${profile.grade} entsprechen.
4.  **Ausgabeformat:** Du musst die Ausgabe als einzelnes JSON-Objekt formatieren, das dem vorgegebenen Schema entspricht.

Generiere jetzt die 5 Fragen für die Probeklausur zum Thema "${topic}".
`;

    if (context?.base64Data) {
        parts.push({
            inlineData: {
                mimeType: context.mimeType,
                data: context.base64Data,
            },
        });
        const contextInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT (HÖCHSTE PRIORITÄT - QUIZ MODE)

Erstelle die Fragen AUSSCHLIESSLICH basierend auf dem Inhalt des angehängten Dokuments "${context.name}".
Ignoriere allgemeines Wissen, das nicht im Dokument steht.
---
`;
        systemInstruction = contextInstruction + "\n" + systemInstruction;
        prompt = `Erstelle eine Probeklausur (5 Fragen) basierend auf dem Dokument "${context.name}".`;
    } else if (context) {
         const contextInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT (HÖCHSTE PRIORITÄT - QUIZ MODE)

Erstelle die Fragen AUSSCHLIESSLICH basierend auf dem Inhalt des folgenden Dokuments.
Ignoriere allgemeines Wissen, das nicht im Dokument steht.

**DOKUMENTENNAME:** "${context.name}"
**INHALT:**
\`\`\`
${context.content}
\`\`\`
---
`;
        systemInstruction = contextInstruction + "\n" + systemInstruction;
        prompt = `Erstelle eine Probeklausur (5 Fragen) basierend auf dem Dokument "${context.name}".`;
    }
    
    parts.push({ text: prompt });


    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: parts },
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        questions: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    id: { type: Type.STRING, description: "Eine eindeutige ID für die Frage, z.B. 'q1'." },
                                    question: { type: Type.STRING, description: "Der vollständige Fragetext." },
                                    type: { type: Type.STRING, description: "'multiple-choice' oder 'open-ended'." },
                                    options: {
                                        type: Type.ARRAY,
                                        description: "Ein Array von 4 Strings für Multiple-Choice-Optionen. Ansonsten weglassen.",
                                        items: { type: Type.STRING }
                                    }
                                },
                                required: ["id", "question", "type"]
                            }
                        }
                    },
                    required: ["questions"]
                }
            }
        });

        const jsonString = response.text.trim();
        return JSON.parse(jsonString) as { questions: MockExamQuestion[] };

    } catch (error) {
        console.error("Error generating mock exam:", error);
        throw new Error("Die KI konnte für dieses Thema keine Probeklausur erstellen. Bitte versuche es erneut.");
    }
}

export async function evaluateExamAndCategorizeErrors(topic: string, userAnswers: UserAnswer[], questions: MockExamQuestion[], profile: UserProfile): Promise<ExamEvaluation> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

// FIX: Close the template literal correctly with a backtick and semicolon.
    const prompt = `
# AUFGABE: TIEFENANALYSE EINER PROBEKLAUSUR

Du bist GENIUS, der KI-Lerncoach. Deine Aufgabe ist es, die Antworten von ${profile.name} auf eine Probeklausur zum Thema **"${topic}"** tiefgehend, fair und extrem konstruktiv zu analysieren. Dein Ziel ist nicht nur die Benotung, sondern die **Identifikation von Fehlermustern** und die Erstellung eines **konkreten Verbesserungsplans**.

**KONTEXT:**
- **Thema:** ${topic}
- **Fragen der Klausur:** ${JSON.stringify(questions)}
- **Antworten des Nutzers:** ${JSON.stringify(userAnswers)}

**ANWEISUNGEN FÜR DIE AUSWERTUNG (STRIKT BEFOLGEN):**

1.  **DETAILLIERTES FEEDBACK PRO FRAGE:**
    *   Gehe jede Frage einzeln durch.
    *   Bestimme die korrekte Antwort.
    *   Vergleiche die Nutzerantwort und bestimme, ob sie korrekt ist (\`isCorrect: true/false\`).
    *   **FEHLERTYP-ANALYSE (SEHR WICHTIG):** Kategorisiere jeden Fehler in **genau eine** der folgenden Kategorien:
        *   \`Wissenslücke\`: Der Nutzer wusste die Antwort grundlegend nicht.
        *   \`Unvollständige Antwort\`: Kernwissen war da, aber wichtige Details fehlten.
        *   \`Transfer-Fehler\`: Die Formel/das Konzept wurde in einem neuen Kontext nicht angewendet.
        *   \`Flüchtigkeitsfehler\`: Einfache Fehler bei leichten Fragen (z.B. Vorzeichen, falsches Wort).
        *   \`Strategie-Fehler\`: Zeitmanagement, Frage falsch verstanden.
        *   \`Kein Fehler\`: Wenn die Antwort korrekt ist.
    *   **ANALYSE:** Formuliere einen Satz, der das Problem auf den Punkt bringt (z.B. "Du kennst die Info, vergisst aber Details unter Druck").
    *   **MASSNAHME:** Gib eine konkrete, umsetzbare Handlungsempfehlung (z.B. "Trainiere, Anforderungen genauer zu lesen").

2.  **GESAMT-FEEDBACK & MUSTERERKENNUNG:**
    *   Formuliere ein motivierendes, zusammenfassendes Feedback.
    *   Identifiziere 2-3 konkrete **Stärken**.
    *   Identifiziere 2-3 konkrete **Verbesserungsbereiche**.
    *   **FEHLERMUSTER-ANALYSE:** Analysiere die Verteilung der Fehlertypen aus Schritt 1. Berechne den prozentualen Anteil jedes Fehlertyps und beschreibe die Tendenz (z.B. "35% deiner Fehler sind Unvollständige Antworten, besonders bei zeitgesteuerten Tests").

3.  **BEWERTUNG:**
    *   Berechne die Gesamtpunktzahl (\`overallScore\`) und die Gesamtzahl der Fragen (\`totalQuestions\`).

4.  **AUSGABEFORMAT:**
    *   Die gesamte Auswertung **muss** als einzelnes JSON-Objekt zurückgegeben werden, das exakt dem Schema entspricht.

Führe jetzt die detaillierte Tiefenanalyse durch.
`;
    
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-pro', // Use a more powerful model for this complex analysis
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        overallScore: { type: Type.INTEGER },
                        totalQuestions: { type: Type.INTEGER },
                        overallFeedback: { type: Type.STRING },
                        strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                        areasForImprovement: { type: Type.ARRAY, items: { type: Type.STRING } },
                        detailedFeedbackPerQuestion: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    questionId: { type: Type.STRING },
                                    question: { type: Type.STRING },
                                    userAnswer: { type: Type.STRING },
                                    correctAnswer: { type: Type.STRING },
                                    isCorrect: { type: Type.BOOLEAN },
                                    errorType: { type: Type.STRING },
                                    analysis: { type: Type.STRING },
                                    recommendedAction: { type: Type.STRING }
                                },
                                required: ["questionId", "question", "userAnswer", "correctAnswer", "isCorrect", "errorType", "analysis", "recommendedAction"]
                            }
                        },
                        errorPatternAnalysis: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    errorType: { type: Type.STRING },
                                    percentage: { type: Type.INTEGER },
                                    tendency: { type: Type.STRING }
                                },
                                required: ["errorType", "percentage", "tendency"]
                            }
                        }
                    },
                    required: ["overallScore", "totalQuestions", "overallFeedback", "strengths", "areasForImprovement", "detailedFeedbackPerQuestion", "errorPatternAnalysis"]
                }
            }
        });

        const jsonString = response.text.trim();
        return JSON.parse(jsonString) as ExamEvaluation;

    } catch (error) {
        console.error("Error evaluating mock exam with categorization:", error);
        throw new Error("Die KI konnte die Klausur nicht detailliert auswerten. Bitte versuche es später erneut.");
    }
}


// --- Feynman Flashcard Functions ---

export async function generateFeynmanConcepts(topic: string, profile: UserProfile): Promise<string[]> {
    if (!process.env.API_KEY) throw new Error("API_KEY environment variable not set");
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

    const prompt = `Analysiere das komplexe Thema "${topic}" und zerlege es in 5-10 fundamentale Kernkonzepte, die für ein tiefes Verständnis notwendig sind. Gib nur die Namen der Konzepte als JSON-Array von Strings zurück.`;
    
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        concepts: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING }
                        }
                    },
                    required: ["concepts"]
                }
            }
        });
        const jsonString = response.text.trim();
        const result = JSON.parse(jsonString) as { concepts: string[] };
        return result.concepts;
    } catch (error) {
        console.error("Error generating Feynman concepts:", error);
        throw new Error("Die KI konnte keine Kernkonzepte für dieses Thema extrahieren.");
    }
}


export async function generateFeynmanCard(concept: string, topic: string, profile: UserProfile): Promise<FeynmanFlashcard> {
    if (!process.env.API_KEY) throw new Error("API_KEY environment variable not set");
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

    const prompt = `Erstelle eine "Super-Karteikarte" nach der Feynman-Methode für das Kernkonzept "${concept}" im Kontext des übergeordneten Themas "${topic}". Halte dich exakt an die 5-teilige Struktur und gib das Ergebnis als JSON-Objekt zurück.

1.  **Complex Definition:** Eine kurze, präzise Definition, wie sie in einem Lehrbuch stehen könnte.
2.  **Feynman Simplification:** Erkläre es so einfach, dass ein Kind es verstehen könnte.
3.  **Real-world Analogy:** Finde eine griffige Analogie aus dem Alltag.
4.  **Visual Memory Hook:** Beschreibe ein einprägsames mentales Bild oder eine Szene.
5.  **Test Question:** Formuliere eine Frage, mit der man das Verständnis des Konzepts überprüfen kann.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        complexDefinition: { type: Type.STRING },
                        feynmanSimplification: { type: Type.STRING },
                        realWorldAnalogy: { type: Type.STRING },
                        visualMemoryHook: { type: Type.STRING },
                        testQuestion: { type: Type.STRING }
                    },
                    required: ["complexDefinition", "feynmanSimplification", "realWorldAnalogy", "visualMemoryHook", "testQuestion"]
                }
            }
        });
        const jsonString = response.text.trim();
        return JSON.parse(jsonString) as FeynmanFlashcard;
    } catch (error) {
        console.error(`Error generating Feynman card for "${concept}":`, error);
        throw new Error(`Die KI konnte keine Feynman-Karte für "${concept}" erstellen.`);
    }
}

export async function generateFollowUpSuggestions(lessonContent: string, profile: UserProfile): Promise<{ suggestions: FollowUpSuggestion[] }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    // Use a minimal persona for this specific, structured task
    const systemInstruction = `Du bist ein hilfreicher Lernassistent. Deine Aufgabe ist es, aus einem Lektionstext kontextbezogene Vorschläge zur Vertiefung zu generieren.`;
    
    const prompt = `# AUFGABE: INTERAKTIVE LERN-VORSCHLÄGE GENERIEREN

Analysiere den folgenden Lektionstext, den du einem Schüler gegeben hast. Deine Aufgabe ist es, 3-4 kontextbezogene "Deep Dive"-Vorschläge zu erstellen, die dem Schüler helfen, sein Verständnis zu vertiefen.

**LEKTIONSTEXT:**
---
${lessonContent}
---

**ANWEISUNGEN:**
1.  Identifiziere die Schlüsselkonzepte, komplexesten Teile oder wichtigsten Anwendungen im Text.
2.  Erstelle daraus 3-4 kurze, handlungsorientierte Vorschläge als Fragen oder Aufforderungen in deutscher Sprache.
3.  Kategorisiere jeden Vorschlag mit einem der folgenden Typen:
    *   'simplify': Wenn der Vorschlag darum bittet, etwas einfacher zu erklären.
    *   'example': Wenn der Vorschlag nach einem konkreten Beispiel oder einer Anwendung fragt.
    *   'relation': Wenn der Vorschlag die Verbindung zu einem anderen Thema herstellt.
    *   'pitfall': Wenn der Vorschlag nach häufigen Fehlern oder Missverständnissen fragt.
4.  Gib das Ergebnis als einzelnes JSON-Objekt zurück.

**Beispiel für einen Vorschlag:**
{ "prompt": "Gib mir ein Alltags-Beispiel für die Osmose.", "icon": "example" }`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        suggestions: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    prompt: { type: Type.STRING },
                                    icon: { type: Type.STRING }
                                },
                                required: ["prompt", "icon"]
                            }
                        }
                    },
                    required: ["suggestions"]
                }
            }
        });

        const jsonString = response.text.trim();
        return JSON.parse(jsonString) as { suggestions: FollowUpSuggestion[] };

    } catch (error) {
        console.error("Error generating follow-up suggestions:", error);
        // Return an empty array on failure to not break the UI
        return { suggestions: [] };
    }
}

export async function generateLearningQuestChain(topic: string, profile: UserProfile): Promise<LearningQuest> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

    const prompt = `# SONDERAUFTRAG: LERN-ABENTEUER ERSTELLEN

Du bist GENIUS, aber heute agierst du zusätzlich als **Game Designer**. Deine Aufgabe ist es, ein fesselndes, gamifiziertes "Lern-Abenteuer" (eine Quest) für ${profile.name} zum Thema **"${topic}"** zu erstellen. Die Quest muss als einzelnes JSON-Objekt zurückgegeben werden.

**ANFORDERUNGEN AN DIE QUEST:**

1.  **Struktur:** Die Quest muss eine Einleitung, 2-3 Kapitel und eine Zusammenfassung haben.
2.  **Ansteigender Schwierigkeitsgrad:**
    *   **Kapitel 1:** Beginne mit 2-3 einfachen Wissensfragen (\`multiple-choice\`), um die Grundlagen zu festigen.
    *   **Kapitel 2:** Führe 2 mittelschwere Fragen ein, die eine kurze Erklärung erfordern (\`open-ended\`).
    *   **Kapitel 3 (Optional, aber empfohlen):** Erstelle eine anspruchsvolle "Boss-Frage" (\`open-ended\`), die Transferwissen erfordert.
3.  **Inhalte:** Schreibe die Einleitungen und Fragen in deinem motivierenden, spielerischen Persönlichkeitsstil.
4.  **Antworten:** Gib für jede Frage die korrekte Antwort an, damit die App die Eingabe des Nutzers überprüfen kann.
5.  **JSON-Format:** Halte dich strikt an das vorgegebene JSON-Schema.

Generiere jetzt das Lern-Abenteuer für "${topic}".`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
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
                                    intro: { type: Type.STRING },
                                    questions: {
                                        type: Type.ARRAY,
                                        items: {
                                            type: Type.OBJECT,
                                            properties: {
                                                questionText: { type: Type.STRING },
                                                type: { type: Type.STRING, description: "'multiple-choice' or 'open-ended'." },
                                                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                                                correctAnswer: { type: Type.STRING }
                                            },
                                            required: ["questionText", "type", "correctAnswer"]
                                        }
                                    }
                                },
                                required: ["title", "intro", "questions"]
                            }
                        },
                        summary: { type: Type.STRING }
                    },
                    required: ["topic", "introduction", "chapters", "summary"]
                }
            }
        });

        const jsonString = response.text.trim();
        return JSON.parse(jsonString) as LearningQuest;

    } catch (error) {
        console.error("Error generating learning quest from Gemini:", error);
        throw new Error("Die KI konnte für dieses Thema kein Lern-Abenteuer erstellen. Bitte versuche es erneut.");
    }
}

export async function generateNextLessonChunk(lessonHistory: string, topic: string, profile: UserProfile): Promise<string> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

    const prompt = `# SONDERAUFTRAG: EINE LEKTION SCHRITTWEISE FORTSETZEN

# ANWEISUNG: Dies ist die Fortsetzung einer bestehenden Konversation. Begrüße den Nutzer NICHT erneut. Fahre direkt mit dem nächsten logischen Punkt der Lektion fort.

Deine Aufgabe ist es, eine Lerneinheit für ${profile.name} zum Thema **"${topic}"** fortzusetzen. Du hast bereits einen Teil der Lektion erklärt. Jetzt musst du den **nächsten logischen Abschnitt** generieren.

**WICHTIG:**
1.  **Analysiere den bisherigen Verlauf:** Lies genau, was bereits erklärt wurde.
2.  **Bestimme den nächsten Schritt:** Was ist der nächste logische Punkt, das nächste Konzept oder die nächste Vertiefungsebene?
3.  **Generiere nur den nächsten Abschnitt:** Schreibe **nicht** die gesamte Lektion neu, sondern nur den nächsten Teil.
4.  **Halte es kurz:** Der neue Abschnitt sollte nicht zu lang sein, um den Nutzer nicht zu überfordern.
5.  **Behalte den Kontext:** Stelle sicher, dass der neue Abschnitt nahtlos an den vorherigen anknüpft.

**BISHERIGER LEKTIONSVERLAUF:**
---
${lessonHistory}
---

Generiere jetzt den nächsten, logisch folgenden Abschnitt der Lektion. Halte dich an deine Persönlichkeits- und Formatierungsrichtlinien.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
            }
        });
        return response.text;
    } catch (error) {
        console.error("Error generating next lesson chunk:", error);
        throw new Error("Die KI konnte die Lektion nicht fortsetzen.");
    }
}

export async function generateVerificationQuestion(lessonChunk: string, profile: UserProfile): Promise<{ question: string; correctAnswer: string }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = `Du bist ein Lern-Assistent. Deine Aufgabe ist es, basierend auf einem Text eine präzise Frage zu erstellen, um das Verständnis zu prüfen.`;

    const prompt = `Analysiere den folgenden Textabschnitt, der gerade einem Schüler erklärt wurde. Erstelle EINE kurze, prägnante Frage, die das Kernkonzept dieses Abschnitts überprüft. Gib zusätzlich die korrekte, kurze Antwort an.

**TEXTABSCHNITT:**
---
${lessonChunk}
---

Formatiere deine Ausgabe als JSON-Objekt.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        question: { type: Type.STRING, description: "Die Überprüfungsfrage." },
                        correctAnswer: { type: Type.STRING, description: "Die korrekte Antwort auf die Frage." }
                    },
                    required: ["question", "correctAnswer"]
                }
            }
        });
        const jsonString = response.text.trim();
        return JSON.parse(jsonString);
    } catch (error) {
        console.error("Error generating verification question:", error);
        throw new Error("Konnte keine Überprüfungsfrage erstellen.");
    }
}

export async function evaluateVerificationAnswer(question: string, correctAnswer: string, userAnswer: string, profile: UserProfile): Promise<{ isCorrect: boolean; feedback: string }> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

    const prompt = `
# AUFGABE: ANTWORT-EVALUIERUNG

Du bist GENIUS, der KI-Lerncoach. Bewerte die Antwort des Nutzers auf deine Überprüfungsfrage. Sei fair und erkenne auch semantisch korrekte Antworten an, die nicht wörtlich mit der Musterlösung übereinstimmen.

- **Frage:** "${question}"
- **Erwartete Antwort (Referenz):** "${correctAnswer}"
- **Antwort des Nutzers:** "${userAnswer}"

**ANWEISUNGEN:**
1.  Vergleiche die Antwort des Nutzers mit der erwarteten Antwort.
2.  Bestimme, ob die Antwort des Nutzers inhaltlich korrekt ist.
3.  Gib ein kurzes, konstruktives Feedback auf Deutsch.
4.  Formatiere deine Ausgabe als JSON-Objekt.
`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        isCorrect: { type: Type.BOOLEAN, description: "Ist die Antwort des Nutzers korrekt?" },
                        feedback: { type: Type.STRING, description: "Kurzes, konstruktives Feedback." }
                    },
                    required: ["isCorrect", "feedback"]
                }
            }
        });
        const jsonString = response.text.trim();
        return JSON.parse(jsonString);
    } catch (error) {
        console.error("Error evaluating verification answer:", error);
        throw new Error("Konnte die Antwort nicht auswerten.");
    }
}

export async function generateMnemonics(topic: string, profile: UserProfile, context?: DocumentContext | null): Promise<Mnemonic[]> {
    if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    let systemInstruction = createPersonaInstruction(profile);
    const parts: Part[] = [];

    let contextInstruction = '';
    if (context?.base64Data) {
        parts.push({
            inlineData: {
                mimeType: context.mimeType,
                data: context.base64Data,
            },
        });
         contextInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT (HÖCHSTE PRIORITÄT)

Analysiere das folgende Dokument ("${context.name}") EXTREM GENAU.
Du suchst speziell nach:
1.  **Tabellen** (z.B. Oxidationszahlen, Präfixe).
2.  **Regeln** (z.B. Nomenklatur, Reihenfolgen).
3.  **Listen** (z.B. Ausnahmen).

Deine Aufgabe ist es, für genau diese schwierigen Inhalte kreative Merkhilfen zu erstellen.
---
`;
    } else if (context) {
         contextInstruction = `
---
# 📜 DOKUMENTEN-KONTEXT (HÖCHSTE PRIORITÄT)

Analysiere das folgende Dokument ("${context.name}") EXTREM GENAU.
Du suchst speziell nach:
1.  **Tabellen** (z.B. Oxidationszahlen, Präfixe).
2.  **Regeln** (z.B. Nomenklatur, Reihenfolgen).
3.  **Listen** (z.B. Ausnahmen).

**INHALT:**
\`\`\`
${context.content}
\`\`\`
---
`;
    }

    const mnemonicsPrompt = `
# AUFGABE: ESELSBRÜCKEN-GENERATOR (MNEMONICS)

${contextInstruction}

Erstelle eine Liste von **5 genialen, einprägsamen Eselsbrücken** (Mnemonics) für das Thema "${topic}" (oder basierend auf dem Dokumenteninhalt).

**Anforderungen:**
1.  **Kreativ:** Nutze Reime, lustige Sätze ("Mein Vater Erklärt Mir Jeden Sonntag Unsere Neun Planeten"), visuelle Geschichten oder Akronyme.
2.  **Spezifisch:** Wenn das Dokument Tabellen enthält (z.B. Chemie Oxidationszahlen: +1, +2, etc.), erstelle einen Merksatz, der die Elemente den Zahlen zuordnet.
3.  **Format:** Gib das Ergebnis als JSON-Objekt zurück.

Generiere jetzt die Eselsbrücken.
`;

    parts.push({ text: mnemonicsPrompt });

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: parts },
            config: {
                systemInstruction: systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        mnemonics: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    term: { type: Type.STRING, description: "Der Begriff oder die Regel." },
                                    mnemonic: { type: Type.STRING, description: "Die eigentliche Eselsbrücke (Reim, Satz, etc.)." },
                                    explanation: { type: Type.STRING, description: "Kurze Erklärung, warum das so ist." },
                                    type: { type: Type.STRING, enum: ['rhyme', 'acronym', 'visual', 'story'] }
                                },
                                required: ["term", "mnemonic", "explanation", "type"]
                            }
                        }
                    },
                    required: ["mnemonics"]
                }
            }
        });

        const jsonString = response.text.trim();
        const result = JSON.parse(jsonString) as { mnemonics: Mnemonic[] };
        return result.mnemonics;

    } catch (error) {
        console.error("Error generating mnemonics from Gemini:", error);
        throw new Error("Failed to generate mnemonics.");
    }
}

// --- NEW: Categorize Knowledge Content ---
export async function categorizeKnowledge(content: string, profile: UserProfile, sourceDocName?: string): Promise<{ subject: string, topicArea: string, title: string }> {
    if (!process.env.API_KEY) throw new Error("API_KEY environment variable not set");
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

    const prompt = `
# AUFGABE: INHALTS-ANALYSE & KATEGORISIERUNG

Analysiere den folgenden Lerninhalt und ordne ihn in das Schulsystem von ${profile.country} ein.
Du musst ein JSON-Objekt zurückgeben mit:
1.  \`subject\`: Das Schulfach (z.B. Chemie, Geschichte, Mathe).
2.  \`topicArea\`: Das grobe Themengebiet (z.B. Organische Chemie, 2. Weltkrieg, Analysis).
3.  \`title\`: Ein kurzer, prägnanter Titel für diesen spezifischen Eintrag (max. 5 Wörter).

**INHALT:**
"${content.substring(0, 1000)}..." ${sourceDocName ? `(aus Dokument: ${sourceDocName})` : ''}
`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        subject: { type: Type.STRING },
                        topicArea: { type: Type.STRING },
                        title: { type: Type.STRING }
                    },
                    required: ["subject", "topicArea", "title"]
                }
            }
        });
        return JSON.parse(response.text.trim()) as { subject: string, topicArea: string, title: string };
    } catch (error) {
        console.error("Error categorizing knowledge:", error);
        return { subject: "Allgemein", topicArea: "Notizen", title: "Neuer Eintrag" }; // Fallback
    }
}

// --- NEW: Generate Flashcards directly from content string ---
export async function generateFlashcardsFromContent(content: string, profile: UserProfile): Promise<{ cards: Flashcard[] }> {
    if (!process.env.API_KEY) throw new Error("API_KEY environment variable not set");
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const systemInstruction = createPersonaInstruction(profile);

    const prompt = `
# AUFGABE: KARTEIKARTEN AUS TEXT ERSTELLEN

Analysiere den folgenden Text und erstelle daraus 5 effektive Lernkarten (Frage & Antwort).

**TEXT:**
---
${content}
---

Format: JSON-Objekt.
`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        cards: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    question: { type: Type.STRING },
                                    answer: { type: Type.STRING }
                                },
                                required: ["question", "answer"]
                            }
                        }
                    },
                    required: ["cards"]
                }
            }
        });
        return JSON.parse(response.text.trim()) as { cards: Flashcard[] };
    } catch (error) {
        console.error("Error generating flashcards from content:", error);
        throw new Error("Konnte keine Karteikarten aus diesem Inhalt erstellen.");
    }
}

import type { GamificationState, GamificationEvent, AchievementDefinition } from '../types';

const XP_FOR_LEVEL = [0, 100, 250, 500, 1000, 2000, 3500, 5000]; // XP needed to reach level n
const XP_PER_EVENT: Record<GamificationEvent, number> = {
    task_completed: 10,
    work_session_completed: 25,
    flashcards_generated: 15,
    guided_session_completed: 50,
    test_simulation_completed: 75,
};

const achievementDefinitions: AchievementDefinition[] = [
    { id: 'first_steps', name: 'Erste Schritte', description: 'Schließe deine erste Aufgabe ab.', condition: state => state.stats.tasksCompleted >= 1, xp: 20 },
    { id: 'marathon_runner', name: 'Marathon-Lerner', description: 'Schließe 10 Aufgaben ab.', condition: state => state.stats.tasksCompleted >= 10, xp: 100 },
    { id: 'focused', name: 'Fokussiert', description: 'Schließe deine erste Arbeits-Session ab.', condition: state => state.stats.workSessionsCompleted >= 1, xp: 50 },
    { id: 'quick_learner', name: 'Schnell-Lerner', description: 'Generiere deine ersten Karteikarten.', condition: state => state.stats.flashcardsGenerated >= 1, xp: 30 },
    { id: 'guided_explorer', name: 'Geführter Entdecker', description: 'Schließe deine erste geführte Lerneinheit ab.', condition: state => state.stats.guidedSessionsCompleted >= 1, xp: 75 },
    { id: 'test_ready', name: 'Prüfungs-Bereit', description: 'Schließe deine erste Test-Simulation ab.', condition: state => state.stats.testSimulationsCompleted >= 1, xp: 100 },
    { id: 'on_fire', name: 'On Fire!', description: 'Erreiche einen Lern-Streak von 3 Tagen.', condition: state => state.currentStreak >= 3, xp: 150 },
    { id: 'unstoppable', name: 'Unaufhaltsam', description: 'Erreiche einen Lern-Streak von 7 Tagen.', condition: state => state.currentStreak >= 7, xp: 300 },
    { id: 'level_5', name: 'Level 5!', description: 'Erreiche Level 5.', condition: state => state.level >= 5, xp: 250 },
];


export class GamificationService {
    private state: GamificationState;
    private static STORAGE_KEY = 'gamification_state';

    constructor() {
        this.state = this.loadState();
        this.updateStreak();
    }

    private getInitialState(): GamificationState {
        return {
            xp: 0,
            level: 1,
            currentStreak: 0,
            lastActivityDate: null,
            achievements: achievementDefinitions.map(def => ({ id: def.id, unlocked: false })),
            stats: {
                tasksCompleted: 0,
                workSessionsCompleted: 0,
                flashcardsGenerated: 0,
                guidedSessionsCompleted: 0,
                testSimulationsCompleted: 0,
            },
        };
    }
    
    private loadState(): GamificationState {
        try {
            const savedState = localStorage.getItem(GamificationService.STORAGE_KEY);
            if (savedState) {
                const parsed = JSON.parse(savedState);
                // Make sure all achievements are present
                const currentAchievementIds = new Set(parsed.achievements.map((a: {id: string}) => a.id));
                const missingAchievements = achievementDefinitions
                    .filter(def => !currentAchievementIds.has(def.id))
                    .map(def => ({ id: def.id, unlocked: false }));
                if (missingAchievements.length > 0) {
                    parsed.achievements.push(...missingAchievements);
                }
                // Ensure new stats are present
                if (!parsed.stats.testSimulationsCompleted) {
                    parsed.stats.testSimulationsCompleted = 0;
                }
                return parsed;
            }
        } catch (error) {
            console.error("Failed to load gamification state:", error);
        }
        return this.getInitialState();
    }

    private saveState() {
        try {
            localStorage.setItem(GamificationService.STORAGE_KEY, JSON.stringify(this.state));
        } catch (error) {
            console.error("Failed to save gamification state:", error);
        }
    }
    
    public getState(): GamificationState {
        return this.state;
    }

    public getDefinitions() {
        return achievementDefinitions;
    }

    public getXpForNextLevel(): { currentLevelXp: number, nextLevelXp: number } {
        const currentLevelXp = XP_FOR_LEVEL[this.state.level -1] || 0;
        const nextLevelXp = XP_FOR_LEVEL[this.state.level] || (this.state.xp + 100);
        return { currentLevelXp, nextLevelXp };
    }

    private updateStreak() {
        if (!this.state.lastActivityDate) {
            this.state.currentStreak = 0;
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const lastDate = new Date(this.state.lastActivityDate);
        lastDate.setHours(0, 0, 0, 0);
        
        const diffTime = today.getTime() - lastDate.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays > 1) {
            this.state.currentStreak = 0;
        }
    }

    private isNewDay(): boolean {
        if (!this.state.lastActivityDate) return true;
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const lastDate = new Date(this.state.lastActivityDate);
        lastDate.setHours(0, 0, 0, 0);

        return today.getTime() !== lastDate.getTime();
    }

    public trackEvent(event: GamificationEvent): { newLevel: number | null, newAchievements: AchievementDefinition[] } {
        // Update stats
        switch (event) {
            case 'task_completed': this.state.stats.tasksCompleted++; break;
            case 'work_session_completed': this.state.stats.workSessionsCompleted++; break;
            case 'flashcards_generated': this.state.stats.flashcardsGenerated++; break;
            case 'guided_session_completed': this.state.stats.guidedSessionsCompleted++; break;
            case 'test_simulation_completed': this.state.stats.testSimulationsCompleted++; break;
        }

        // Add XP
        const xpGained = XP_PER_EVENT[event];
        this.state.xp += xpGained;

        // Check for level up
        const oldLevel = this.state.level;
        while (this.state.level < XP_FOR_LEVEL.length && this.state.xp >= XP_FOR_LEVEL[this.state.level]) {
            this.state.level++;
        }
        const newLevel = this.state.level > oldLevel ? this.state.level : null;

        // Update streak
        if (this.isNewDay()) {
            this.updateStreak(); // This will reset if diffDays > 1
            if (this.state.currentStreak === 0) {
                this.state.currentStreak = 1;
            } else {
                this.state.currentStreak++;
            }
        }
        this.state.lastActivityDate = Date.now();
        
        // Check for new achievements
        const newAchievements: AchievementDefinition[] = [];
        this.state.achievements.forEach(achStatus => {
            if (!achStatus.unlocked) {
                const def = achievementDefinitions.find(d => d.id === achStatus.id);
                if (def && def.condition(this.state)) {
                    achStatus.unlocked = true;
                    achStatus.unlockedAt = Date.now();
                    this.state.xp += def.xp;
                    newAchievements.push(def);
                }
            }
        });
        
        // Check for level up again after achievement XP
        if(newAchievements.length > 0) {
             const levelBeforeAchievement = this.state.level;
             while (this.state.level < XP_FOR_LEVEL.length && this.state.xp >= XP_FOR_LEVEL[this.state.level]) {
                this.state.level++;
            }
             if (this.state.level > levelBeforeAchievement && !newLevel) {
                 // only set newLevel if it wasn't already set from the initial XP gain
                return { newLevel: this.state.level, newAchievements };
             }
        }

        this.saveState();
        return { newLevel, newAchievements };
    }
}
export interface StoredMemory {
  id: string;
  content: string;
  category: 'preference' | 'schedule' | 'routine' | 'goal' | 'custom';
  createdAt: string;
}

const STORAGE_KEY = 'the_system_assistant_memories_v1';

class AssistantMemoryManager {
  private static instance: AssistantMemoryManager;
  private memories: StoredMemory[] = [];

  private constructor() {
    this.loadMemories();
  }

  public static getInstance(): AssistantMemoryManager {
    if (!AssistantMemoryManager.instance) {
      AssistantMemoryManager.instance = new AssistantMemoryManager();
    }
    return AssistantMemoryManager.instance;
  }

  public getMemories(): StoredMemory[] {
    return [...this.memories];
  }

  public addMemory(content: string, category: StoredMemory['category'] = 'preference'): StoredMemory {
    // Avoid exact duplicate content
    const normalizedContent = content.trim();
    const existing = this.memories.find(m => m.content.toLowerCase() === normalizedContent.toLowerCase());
    if (existing) return existing;

    const newMemory: StoredMemory = {
      id: 'mem-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      content: normalizedContent,
      category,
      createdAt: new Date().toISOString(),
    };

    this.memories.push(newMemory);
    this.saveMemories();
    return newMemory;
  }

  public deleteMemory(id: string): void {
    this.memories = this.memories.filter(m => m.id !== id);
    this.saveMemories();
  }

  public clearAllMemories(): void {
    this.memories = [];
    this.saveMemories();
  }

  // Auto-extract preferences from user input strings
  public autoExtractMemories(userInput: string): StoredMemory | null {
    const input = userInput.toLowerCase();
    
    // Check patterns like: "i prefer X", "remember that X", "my routine is X", "my favorite X is Y"
    if (input.startsWith('i prefer ') || input.includes('i prefer studying') || input.includes('i prefer working')) {
      const match = userInput.match(/i prefer\s+(.*)/i);
      if (match && match[1]) {
        return this.addMemory(`Prefers ${match[1].trim()}`, 'preference');
      }
    }

    if (input.startsWith('remember that ') || input.includes('remember to ') || input.includes('remember my ')) {
      const match = userInput.match(/remember (?:that|to|my)\s+(.*)/i);
      if (match && match[1]) {
        return this.addMemory(`Remember: ${match[1].trim()}`, 'custom');
      }
    }

    return null;
  }

  private saveMemories(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.memories));
      }
    } catch {}
  }

  private loadMemories(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          this.memories = JSON.parse(saved);
        } else {
          // Seed standard starting system context memory items
          this.memories = [
            { id: 'seed-1', content: 'Prefers 25-minute Pomodoro sprints for deep study.', category: 'preference', createdAt: new Date().toISOString() },
            { id: 'seed-2', content: 'Maintains daily focus milestones for Rank Tier progression.', category: 'routine', createdAt: new Date().toISOString() },
          ];
        }
      }
    } catch {
      this.memories = [];
    }
  }
}

export const assistantMemory = AssistantMemoryManager.getInstance();

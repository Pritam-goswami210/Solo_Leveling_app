import { VoiceProfile, VoiceProfileId, VoiceSettings, VoiceEmotionIntent, SpeakOptions } from './types';

export const ORIGINAL_VOICE_PROFILES: Record<VoiceProfileId, VoiceProfile> = {
  female_warm: {
    id: 'female_warm',
    name: 'Female — Warm (Aria)',
    gender: 'female',
    description: 'Youthful, warm, intelligent, and subtly playful with a natural conversational rhythm.',
    defaultPitch: 1.12,
    defaultRate: 1.02,
    previewSample: "Hey there! I'm ready whenever you are. Let's make today count.",
  },
  female_calm: {
    id: 'female_calm',
    name: 'Female — Calm (Serena)',
    gender: 'female',
    description: 'Soft, poised, reassuring, and grounded with a relaxed cadence.',
    defaultPitch: 1.04,
    defaultRate: 0.98,
    previewSample: "Take your time. I've organized your schedule so you can focus on one thing at a time.",
  },
  female_confident: {
    id: 'female_confident',
    name: 'Female — Confident (Nova)',
    gender: 'female',
    description: 'Crisp, articulate, focused, and energetic with clear technical delivery.',
    defaultPitch: 1.16,
    defaultRate: 1.05,
    previewSample: "Target verified. All objectives are locked in and ready for execution.",
  },
  male_calm: {
    id: 'male_calm',
    name: 'Male — Calm (Atlas)',
    gender: 'male',
    description: 'Deep, steady, reassuring, and thoughtful.',
    defaultPitch: 0.92,
    defaultRate: 0.98,
    previewSample: "All systems are steady. Let's work through your priorities step by step.",
  },
  male_professional: {
    id: 'male_professional',
    name: 'Male — Professional (Orion)',
    gender: 'male',
    description: 'Focused, sharp, authoritative, and efficient.',
    defaultPitch: 0.98,
    defaultRate: 1.04,
    previewSample: "Directives synchronized. Your daily milestone breakdown is ready.",
  },
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  profileId: 'female_warm',
  language: 'auto',
  speakingSpeed: 1.0,
  volume: 1.0,
  autoSpeak: true,
  conversationMode: 'continuous',
};

export interface SpeechProvider {
  getAvailableVoices(): SpeechSynthesisVoice[];
  speak(text: string, settings: VoiceSettings, options?: SpeakOptions): void;
  stop(): void;
  isSpeaking(): boolean;
  pause(): void;
  resume(): void;
}

class WebSpeechProvider implements SpeechProvider {
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private isCurrentlySpeaking = false;
  private sentenceQueue: string[] = [];
  private currentChunkIndex = 0;
  private totalWordsInFullText = 0;
  private currentWordOffset = 0;
  private activeOptions?: SpeakOptions;
  private activeSettings?: VoiceSettings;

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    return window.speechSynthesis.getVoices();
  }

  public isSpeaking(): boolean {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    return this.isCurrentlySpeaking || window.speechSynthesis.speaking;
  }

  public stop(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    this.isCurrentlySpeaking = false;
    this.activeUtterance = null;
    this.sentenceQueue = [];
    this.currentChunkIndex = 0;
    this.currentWordOffset = 0;
    this.activeOptions?.onEnd?.();
  }

  public pause(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
  }

  public resume(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
  }

  // Pre-process text for natural conversational flow & correct pronunciation
  private normalizeText(text: string): string {
    return text
      .replace(/[\*\#\_\`\~]/g, '') // remove markdown symbols
      .replace(/(\d+)\s*XP/gi, '$1 experience points') // natural number reading
      .replace(/(\d{1,2}):(\d{2})/g, '$1 $2') // natural time reading e.g. "6 00"
      .replace(/\s+/g, ' ')
      .trim();
  }

  private selectBestVoice(settings: VoiceSettings): SpeechSynthesisVoice | null {
    const voices = this.getAvailableVoices();
    if (voices.length === 0) return null;

    // If explicit voice URI is selected
    if (settings.selectedVoiceURI) {
      const match = voices.find(v => v.voiceURI === settings.selectedVoiceURI);
      if (match) return match;
    }

    const profile = ORIGINAL_VOICE_PROFILES[settings.profileId] || ORIGINAL_VOICE_PROFILES.female_warm;
    const isFemale = profile.gender === 'female';
    const lang = settings.language === 'hi-IN' ? 'hi' : 'en';

    // Priority ranker for natural neural voices:
    // 1. Natural / Neural voices (Edge / Chrome / Apple Neural)
    // 2. Google High-Quality voices
    // 3. System quality matching gender and language
    const scoredVoices = voices.map(v => {
      let score = 0;
      const name = v.name.toLowerCase();
      const voiceLang = v.lang.toLowerCase();

      // Language match
      if (lang === 'hi' && (voiceLang.startsWith('hi') || name.includes('hindi') || name.includes('swara') || name.includes('madhur'))) {
        score += 50;
      } else if (lang === 'en' && voiceLang.startsWith('en')) {
        score += 20;
      }

      // Neural / Natural Quality keywords
      if (name.includes('natural') || name.includes('neural') || name.includes('online') || name.includes('enhanced')) {
        score += 30;
      }
      if (name.includes('google') || name.includes('siri') || name.includes('jenny') || name.includes('aria') || name.includes('zira') || name.includes('samantha')) {
        score += 15;
      }

      // Gender preference matching
      if (isFemale) {
        if (name.includes('female') || name.includes('jenny') || name.includes('aria') || name.includes('samantha') || name.includes('zira') || name.includes('victoria') || name.includes('swara') || name.includes('kore')) {
          score += 25;
        } else if (name.includes('male') || name.includes('david') || name.includes('guy') || name.includes('george')) {
          score -= 20;
        }
      } else {
        if (name.includes('male') || name.includes('guy') || name.includes('david') || name.includes('george') || name.includes('madhur') || name.includes('fenrir')) {
          score += 25;
        } else if (name.includes('female') || name.includes('jenny') || name.includes('zira')) {
          score -= 20;
        }
      }

      return { voice: v, score };
    });

    scoredVoices.sort((a, b) => b.score - a.score);
    return scoredVoices[0]?.voice || voices[0];
  }

  // Calculate dynamic prosody (pitch, rate) based on emotion intent and user settings
  private calculateProsody(settings: VoiceSettings, intent: VoiceEmotionIntent = 'normal') {
    const profile = ORIGINAL_VOICE_PROFILES[settings.profileId] || ORIGINAL_VOICE_PROFILES.female_warm;
    let basePitch = profile.defaultPitch;
    let baseRate = profile.defaultRate * settings.speakingSpeed;

    switch (intent) {
      case 'task_completed':
        basePitch += 0.05;
        baseRate += 0.03;
        break;
      case 'level_up':
        basePitch += 0.08;
        baseRate += 0.05;
        break;
      case 'warning':
        basePitch -= 0.04;
        baseRate = Math.max(0.9, baseRate - 0.03);
        break;
      case 'error':
        basePitch -= 0.02;
        baseRate = Math.max(0.92, baseRate - 0.02);
        break;
      case 'explanation':
        basePitch = Math.max(0.98, basePitch - 0.02);
        baseRate = Math.max(0.95, baseRate - 0.02);
        break;
      case 'casual':
      case 'normal':
      default:
        // Keep natural profile prosody
        break;
    }

    return {
      pitch: Math.min(1.5, Math.max(0.7, basePitch)),
      rate: Math.min(1.4, Math.max(0.8, baseRate)),
      volume: Math.min(1.0, Math.max(0.0, settings.volume)),
    };
  }

  public speak(text: string, settings: VoiceSettings, options?: SpeakOptions): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options?.onError?.(new Error('SpeechSynthesis not supported'));
      return;
    }

    // Stop any current ongoing speech cleanly
    this.stop();

    const normalized = this.normalizeText(text);
    if (!normalized) {
      options?.onEnd?.();
      return;
    }

    this.activeOptions = options;
    this.activeSettings = settings;
    this.isCurrentlySpeaking = true;

    // Split cleanly into natural conversational sentences (prevents browser utterance cancellation)
    const sentences = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [normalized];
    this.sentenceQueue = sentences.map(s => s.trim()).filter(Boolean);
    this.totalWordsInFullText = normalized.split(/\s+/).filter(Boolean).length;
    this.currentChunkIndex = 0;
    this.currentWordOffset = 0;

    options?.onStart?.();
    this.speakCurrentQueueChunk();
  }

  private speakCurrentQueueChunk(): void {
    if (!this.isCurrentlySpeaking || this.currentChunkIndex >= this.sentenceQueue.length) {
      this.isCurrentlySpeaking = false;
      this.activeOptions?.onEnd?.();
      return;
    }

    const chunk = this.sentenceQueue[this.currentChunkIndex];
    const chunkWords = chunk.split(/\s+/).filter(Boolean);
    const utterance = new SpeechSynthesisUtterance(chunk);

    const voice = this.selectBestVoice(this.activeSettings || DEFAULT_VOICE_SETTINGS);
    if (voice) utterance.voice = voice;

    const prosody = this.calculateProsody(
      this.activeSettings || DEFAULT_VOICE_SETTINGS,
      this.activeOptions?.intent || 'normal'
    );

    utterance.pitch = prosody.pitch;
    utterance.rate = prosody.rate;
    utterance.volume = prosody.volume;

    utterance.onboundary = (event: SpeechSynthesisEvent) => {
      if (event.name === 'word' && this.activeOptions?.onWord) {
        const charIdx = event.charIndex;
        const sub = chunk.substring(0, charIdx);
        const wordIdxInChunk = sub.split(/\s+/).filter(Boolean).length;
        const absoluteWordIdx = this.currentWordOffset + wordIdxInChunk;
        const currentWord = chunkWords[wordIdxInChunk] || '';
        this.activeOptions.onWord(currentWord, absoluteWordIdx, this.totalWordsInFullText);
      }
    };

    utterance.onend = () => {
      this.currentWordOffset += chunkWords.length;
      this.currentChunkIndex++;
      // Brief natural pause between sentences (50ms)
      setTimeout(() => {
        this.speakCurrentQueueChunk();
      }, 50);
    };

    utterance.onerror = (err) => {
      if (err.error !== 'interrupted' && err.error !== 'canceled') {
        console.warn('Speech chunk notice:', err.error);
      }
      this.currentWordOffset += chunkWords.length;
      this.currentChunkIndex++;
      this.speakCurrentQueueChunk();
    };

    this.activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  }
}

// Singleton Voice Engine Manager
class VoiceEngineManager {
  private static instance: VoiceEngineManager;
  private provider: SpeechProvider;
  private settings: VoiceSettings = { ...DEFAULT_VOICE_SETTINGS };

  private constructor() {
    this.provider = new WebSpeechProvider();
    this.loadSettings();
  }

  public static getInstance(): VoiceEngineManager {
    if (!VoiceEngineManager.instance) {
      VoiceEngineManager.instance = new VoiceEngineManager();
    }
    return VoiceEngineManager.instance;
  }

  public setProvider(provider: SpeechProvider): void {
    this.provider.stop();
    this.provider = provider;
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.provider.getAvailableVoices();
  }

  public getSettings(): VoiceSettings {
    return { ...this.settings };
  }

  public updateSettings(newSettings: Partial<VoiceSettings>): void {
    this.settings = { ...this.settings, ...newSettings };
    this.saveSettings();
  }

  public speak(text: string, options?: SpeakOptions): void {
    if (!this.settings.autoSpeak && !options?.intent) return;
    this.provider.speak(text, this.settings, options);
  }

  public previewVoice(profileId: VoiceProfileId, customVoiceURI?: string): void {
    const profile = ORIGINAL_VOICE_PROFILES[profileId];
    if (!profile) return;
    const testSettings: VoiceSettings = {
      ...this.settings,
      profileId,
      selectedVoiceURI: customVoiceURI,
    };
    this.provider.speak(profile.previewSample, testSettings, {
      intent: 'casual',
    });
  }

  public stop(): void {
    this.provider.stop();
  }

  public isSpeaking(): boolean {
    return this.provider.isSpeaking();
  }

  public pause(): void {
    this.provider.pause();
  }

  public resume(): void {
    this.provider.resume();
  }

  private saveSettings(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('system_voice_settings_v2', JSON.stringify(this.settings));
      }
    } catch {}
  }

  private loadSettings(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('system_voice_settings_v2');
        if (saved) {
          this.settings = { ...DEFAULT_VOICE_SETTINGS, ...JSON.parse(saved) };
        }
      }
    } catch {}
  }
}

export const voiceEngine = VoiceEngineManager.getInstance();

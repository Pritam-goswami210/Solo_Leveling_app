export type VoiceEmotionIntent =
  | 'normal'
  | 'task_completed'
  | 'level_up'
  | 'warning'
  | 'error'
  | 'casual'
  | 'explanation';

export type VoiceProfileId =
  | 'female_warm'
  | 'female_calm'
  | 'female_confident'
  | 'male_calm'
  | 'male_professional';

export interface VoiceProfile {
  id: VoiceProfileId;
  name: string;
  gender: 'female' | 'male';
  description: string;
  defaultPitch: number;
  defaultRate: number;
  previewSample: string;
}

export interface VoiceSettings {
  profileId: VoiceProfileId;
  language: string; // 'en-US' | 'hi-IN' | 'mixed' | 'auto'
  speakingSpeed: number; // 0.8 to 1.3
  volume: number; // 0.0 to 1.0
  autoSpeak: boolean;
  conversationMode: 'continuous' | 'push_to_talk';
  selectedVoiceURI?: string;
}

export interface SpeakOptions {
  intent?: VoiceEmotionIntent;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: any) => void;
  onWord?: (word: string, index: number, totalWords: number) => void;
}

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  Mic,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
  Terminal,
  Square,
  RotateCcw,
  Trash2,
  Zap,
  Activity,
  Radio,
  Cpu,
  CheckCircle2,
  Wrench,
  Bot,
  SlidersHorizontal,
  Compass,
  Layers,
  ArrowRight,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Play,
} from 'lucide-react';
import { JarvisArcReactor } from '../assistant/JarvisArcReactor';
import { assistantCore } from '../../services/assistant/AssistantCore';
import { toolRegistry } from '../../services/assistant/ToolRegistry';
import { AssistantState, AssistantMessage } from '../../services/assistant/types';
import { voiceEngine, ORIGINAL_VOICE_PROFILES } from '../../services/voice/VoiceEngine';
import { VoiceSettings, VoiceProfileId } from '../../services/voice/types';
import { getScreenContextAnalysis } from '../../services/assistant/ScreenContextAwareness';
import { assistantMemory, StoredMemory } from '../../services/assistant/AssistantMemory';

export const AssistantScreen: React.FC = () => {
  const systemContext = useSystem();
  const { user, activeScreen, setActiveScreen } = systemContext;

  // Assistant State & Messages
  const [assistantState, setAssistantState] = useState<AssistantState>(assistantCore.getState());
  const [messages, setMessages] = useState<AssistantMessage[]>(assistantCore.getHistory());
  const [liveText, setLiveText] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');
  const [audioLevel, setAudioLevel] = useState<number>(45);
  const [micStatus, setMicStatus] = useState<string>('Mic Ready — Hold or Tap to speak');
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<'voice' | 'memories'>('voice');
  const [newMemoryText, setNewMemoryText] = useState<string>('');

  // Assistant Memories State
  const [memories, setMemories] = useState<StoredMemory[]>(assistantMemory.getMemories());

  // Voice Settings State
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(voiceEngine.getSettings());

  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef<boolean>(false);
  const isPushToTalkingRef = useRef<boolean>(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Sync SystemContext with Assistant Core
  useEffect(() => {
    assistantCore.setSystemContext(systemContext);
  }, [systemContext]);

  // Subscribe to Assistant Core State Changes
  useEffect(() => {
    const unsubscribe = assistantCore.subscribeState(state => {
      setAssistantState(state);
      setMessages(assistantCore.getHistory());
    });
    return () => unsubscribe();
  }, []);

  // Auto-scroll chat area
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveText]);

  // Continuous Voice Conversation Mode Auto-Restart Trigger
  useEffect(() => {
    if (
      assistantState === 'idle' &&
      voiceSettings.conversationMode === 'continuous' &&
      !isListeningRef.current &&
      !isPushToTalkingRef.current &&
      messages[messages.length - 1]?.role === 'assistant'
    ) {
      const timer = setTimeout(() => {
        startSpeechRecognition(false);
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [assistantState, voiceSettings.conversationMode, messages]);

  // Update Voice Settings Helper
  const handleUpdateVoiceSettings = (updates: Partial<VoiceSettings>) => {
    const next = { ...voiceSettings, ...updates };
    setVoiceSettings(next);
    voiceEngine.updateSettings(updates);
  };

  const handleAddMemory = (content: string) => {
    if (!content.trim()) return;
    assistantMemory.addMemory(content.trim());
    setMemories(assistantMemory.getMemories());
  };

  // Stop & Cancel Active Assistant Response
  const handleCancelResponse = useCallback(() => {
    playSound.tap();
    assistantCore.stopAndCancel();
    setLiveText('');
    stopSpeechRecognition();
  }, []);

  // Clear Conversation Option
  const handleClearConversation = useCallback(() => {
    playSound.tap();
    assistantCore.stopAndCancel();
    setLiveText('');
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const freshInit: AssistantMessage = {
      id: 'msg-init-' + Date.now(),
      role: 'assistant',
      content: `System Command Center reset, ${user.name}. How can I assist your current screen (${activeScreen.toUpperCase()})?`,
      timestamp: time,
    };
    (assistantCore as any).history = [freshInit];
    setMessages([freshInit]);
  }, [user.name, activeScreen]);

  // Replay Speech
  const handleReplayMessage = useCallback((content: string) => {
    playSound.tap();
    voiceEngine.speak(content, { intent: 'casual' });
  }, []);

  // Process User Directive
  const handleExecuteDirective = useCallback(
    async (userInput: string) => {
      const clean = userInput.trim();
      if (!clean) return;

      playSound.tap();
      setTextInput('');
      setLiveText(clean);

      await assistantCore.processUserInput(clean, {
        onStatusUpdate: status => {
          setLiveText(status);
        },
        onPartialText: txt => setLiveText(txt),
        onToolExecute: (name, summary) => {
          setLiveText(`[Executing ${name}] ${summary}`);
        },
        onComplete: () => {
          setMessages(assistantCore.getHistory());
          setMemories(assistantMemory.getMemories());
        },
      });
    },
    []
  );

  // Microphone Audio Capture Stream for Arc Reactor Visuals
  const requestMicStream = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        setMicStatus('🟢 Microphone Synchronized');

        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateLevel = () => {
          if (analyserRef.current) {
            analyserRef.current.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const avg = sum / dataArray.length;
            setAudioLevel(Math.min(100, Math.max(20, avg * 1.6)));
          }
          animFrameRef.current = requestAnimationFrame(updateLevel);
        };
        updateLevel();
        return stream;
      }
    } catch (e) {
      setMicStatus('⚠️ Allow audio access to speak');
      return null;
    }
    return null;
  };

  // Start Speech Recognition
  const startSpeechRecognition = async (isPushToTalk: boolean = false) => {
    if (voiceEngine.isSpeaking() || assistantState === 'speaking') {
      voiceEngine.stop();
      assistantCore.stopAndCancel();
    }

    await requestMicStream();

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicStatus('⚠️ Speech recognition not supported');
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = !isPushToTalk && voiceSettings.conversationMode === 'continuous';
      recognition.interimResults = true;
      recognition.lang = voiceSettings.language === 'hi-IN' ? 'hi-IN' : 'en-US';

      recognition.onstart = () => {
        isListeningRef.current = true;
        isPushToTalkingRef.current = isPushToTalk;
        setMicStatus(isPushToTalk ? '🔴 HOLDING MIC... SPEAK' : '🔴 LISTENING...');
        assistantCore.stopAndCancel();
      };

      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            finalTranscript += item[0].transcript;
          } else {
            interimTranscript += item[0].transcript;
          }
        }

        if (interimTranscript) {
          setLiveText(interimTranscript);
        }

        if (finalTranscript.trim() && !isPushToTalk) {
          setLiveText(finalTranscript.trim());
          handleExecuteDirective(finalTranscript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        isListeningRef.current = false;
        isPushToTalkingRef.current = false;
        setMicStatus(`Mic error: ${event.error}`);
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        isPushToTalkingRef.current = false;
        if (!isPushToTalk && voiceSettings.conversationMode === 'continuous') {
          // Relies on useEffect restart
        } else {
          setMicStatus('Mic Ready — Hold or Tap to speak');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn('Speech Recognition error:', err);
    }
  };

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    isListeningRef.current = false;
    isPushToTalkingRef.current = false;
    setMicStatus('Mic Ready — Hold or Tap to speak');

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
    }
  };

  const handlePushToTalkStart = () => {
    playSound.tap();
    startSpeechRecognition(true);
  };

  const handlePushToTalkEnd = () => {
    if (isPushToTalkingRef.current && recognitionRef.current) {
      setTimeout(() => {
        stopSpeechRecognition();
        if (liveText.trim()) {
          handleExecuteDirective(liveText);
        }
      }, 300);
    }
  };

  const toggleVoiceRecording = () => {
    if (isListeningRef.current) {
      stopSpeechRecognition();
    } else {
      startSpeechRecognition(false);
    }
  };

  const screenContextDirectives: Record<string, string[]> = {
    home: ['What do I have today?', 'What should I do next?', 'Start 25m focus sprint', 'What is my current XP?'],
    tasks: ['Complete this', 'Move this to tomorrow', 'Create study quest', 'What is my XP?'],
    calendar: ['Move this to tomorrow', 'Schedule workout for 7 PM tomorrow', 'Show today schedule'],
    workout: ['Complete workout session', 'Log exercise set', 'Show physical stats'],
    study: ['Start 25m focus sprint', 'Open routine planner', 'Show intelligence stat'],
    stats: ['Why did my Intelligence increase?', 'Explain my current rank', 'Update profile role'],
    progression: ['Show achievements unlocked', 'What is my next title?', 'Show total EXP'],
  };

  const screenAnalysis = getScreenContextAnalysis(systemContext);
  const currentChips = screenContextDirectives[activeScreen] || screenContextDirectives.home;
  const lastAssistantMsg = [...messages].reverse().find(m => m.role === 'assistant');

  return (
    <div className="flex flex-col space-y-4 pb-12 animate-sys-fade text-left select-none">
      {/* ---------------- 1. COMMAND CENTER HEADER HUD ---------------- */}
      <div className="fantasy-card p-4 flex flex-col space-y-3 relative overflow-hidden">
        {/* Holographic background scanlines */}
        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(140,115,35,0.03)_1px,transparent_1px)] bg-[size:100%_4px]" />

        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-md bg-[#090A0F] border border-slate-800 text-[#D4AF37] shadow-inner">
              <Bot className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xs font-display font-black text-amber-500 tracking-widest uppercase">
                  SYSTEM VOICE MATRIX
                </h1>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-[8px] font-bold text-amber-500 border border-amber-500/20 uppercase tracking-widest">
                  {assistantState}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-[#99907C] mt-0.5">
                <span className="flex items-center gap-1">
                  <Compass className="w-3.5 h-3.5 text-amber-500/80" />
                  <span className="tracking-wider uppercase font-semibold">CHAMBER: {activeScreen}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Settings toggler */}
            <button
              onClick={() => { playSound.tap(); setShowSettings(!showSettings); }}
              className={`p-2 rounded-lg border transition-all cursor-pointer ${
                showSettings
                  ? 'bg-amber-500/20 text-[#D4AF37] border-[#D4AF37]'
                  : 'bg-[#121620] border-slate-800 text-[#99907C] hover:text-[#E3E1E9]'
              }`}
              title="Voice Settings HUD"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {/* Reset History button */}
            <button
              onClick={handleClearConversation}
              className="p-2 rounded-lg bg-[#121620] border border-slate-800 hover:border-red-900/60 hover:text-rose-400 text-[#99907C] cursor-pointer transition-all"
              title="Reset Voice Logs"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* ---------------- VOICE & MEMORY CONFIGURATION SETTINGS PANEL ---------------- */}
        {showSettings && (
          <div className="p-3 rounded-lg bg-[#090A0F] border border-slate-800 space-y-3.5 relative z-20 text-xs text-slate-300 font-technical">
            {/* Tab Selectors */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0D0E13] border border-[#292A2F] text-center font-technical text-[10px]">
              <button
                onClick={() => { playSound.tap(); setSettingsTab('voice'); }}
                className={`py-1 rounded-md font-bold transition-all cursor-pointer ${
                  settingsTab === 'voice'
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20 shadow-sm'
                    : 'text-[#99907C] hover:text-[#E3E1E9]'
                }`}
              >
                VOICE SYNTHESIS
              </button>
              <button
                onClick={() => { playSound.tap(); setSettingsTab('memories'); }}
                className={`py-1 rounded-md font-bold transition-all cursor-pointer ${
                  settingsTab === 'memories'
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20 shadow-sm'
                    : 'text-[#99907C] hover:text-[#E3E1E9]'
                }`}
              >
                PREFERENCES ({memories.length})
              </button>
            </div>

            {settingsTab === 'voice' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] text-[#94A3B8] block mb-1 uppercase font-bold tracking-widest">Speech Matrix</label>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={voiceSettings.autoSpeak}
                          onChange={(e) => handleUpdateVoiceSettings({ autoSpeak: e.target.checked })}
                          className="rounded border-slate-800 bg-[#121620] text-amber-500 focus:ring-0 focus:ring-offset-0"
                        />
                        <span>Voice Playback</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={voiceSettings.conversationMode === 'continuous'}
                          onChange={(e) => handleUpdateVoiceSettings({ conversationMode: e.target.checked ? 'continuous' : 'push_to_talk' })}
                          className="rounded border-slate-800 bg-[#121620] text-amber-500 focus:ring-0 focus:ring-offset-0"
                        />
                        <span>Hands-Free Loop</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] text-[#94A3B8] block mb-1 uppercase font-bold tracking-widest">Acoustic Tone</label>
                    <select
                      value={voiceSettings.profileId}
                      onChange={(e) => handleUpdateVoiceSettings({ profileId: e.target.value as VoiceProfileId })}
                      className="w-full bg-[#121620] border border-slate-800 rounded-lg px-2 py-1 text-xs text-[#E3E1E9] focus:outline-none focus:border-amber-500"
                    >
                      {Object.values(ORIGINAL_VOICE_PROFILES).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-2">
                  <div className="flex items-center justify-between text-[9px] tracking-wider text-[#99907C]">
                    <span className="uppercase font-bold">Vocal Amplitude ({Math.round(voiceSettings.volume * 100)}%)</span>
                    <span className="uppercase font-bold">Tempo Speed ({voiceSettings.speakingSpeed}x)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={voiceSettings.volume}
                      onChange={(e) => handleUpdateVoiceSettings({ volume: parseFloat(e.target.value) })}
                      className="accent-amber-500 w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer"
                    />
                    <input
                      type="range"
                      min="0.75"
                      max="1.5"
                      step="0.05"
                      value={voiceSettings.speakingSpeed}
                      onChange={(e) => handleUpdateVoiceSettings({ speakingSpeed: parseFloat(e.target.value) })}
                      className="accent-amber-500 w-full h-1 bg-slate-800 rounded appearance-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[9px] text-[#94A3B8] uppercase font-bold tracking-wider">
                  <span>Persistent Memories</span>
                  <button
                    onClick={() => {
                      playSound.tap();
                      assistantMemory.clearAllMemories();
                      setMemories([]);
                    }}
                    className="text-rose-400 hover:text-rose-300 font-bold hover:underline cursor-pointer"
                  >
                    Wipe State
                  </button>
                </div>

                {memories.length === 0 ? (
                  <p className="text-[#99907C] text-center py-2 italic font-technical text-[10px]">No active preferences recorded in character matrix.</p>
                ) : (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 border border-slate-800 p-2 bg-[#0C0F18] rounded-lg scrollbar-none">
                    {memories.map((m) => (
                      <div key={m.id} className="flex items-center justify-between p-2 rounded bg-[#121620]/60 border border-slate-800/40 gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-[#E2E8F0] truncate font-technical text-[10px]">{m.content}</p>
                          <span className="text-[8px] text-amber-500/80 uppercase tracking-widest">{m.category}</span>
                        </div>
                        <button
                          onClick={() => {
                            playSound.tap();
                            assistantMemory.deleteMemory(m.id);
                            setMemories(assistantMemory.getMemories());
                          }}
                          className="text-[#99907C] hover:text-rose-400 p-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newMemoryText}
                    onChange={(e) => setNewMemoryText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newMemoryText.trim()) {
                        handleAddMemory(newMemoryText);
                        setNewMemoryText('');
                      }
                    }}
                    placeholder="E.g. Prefers studying at night"
                    className="flex-1 bg-[#121620] border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-[#E3E1E9] focus:outline-none focus:border-amber-500 placeholder:text-[#6B6A72]"
                  />
                  <button
                    onClick={() => {
                      if (newMemoryText.trim()) {
                        handleAddMemory(newMemoryText);
                        setNewMemoryText('');
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-500 text-[#3C2F00] font-bold hover:bg-amber-400 cursor-pointer font-display text-[10px] tracking-wider"
                  >
                    RECORD
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* System Active View Context Badge & Live Recommendations */}
        <div className="p-3 rounded-lg bg-black/60 border border-slate-800/80 flex flex-col space-y-1.5 text-[10px] relative z-10">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1">
            <div className="flex items-center gap-1.5 text-slate-300">
              <Layers className="w-3.5 h-3.5 text-amber-500/80" />
              <span className="font-bold text-amber-400 tracking-wider uppercase">{screenAnalysis.badge}</span>
            </div>
            <span className="text-[8px] text-amber-500 font-bold flex items-center gap-1 tracking-widest">
              <Radio className="w-3 h-3 text-amber-500 animate-pulse" />
              TELEMETRY
            </span>
          </div>

          <div className="text-[#E2E8F0] font-semibold">{screenAnalysis.headline}</div>

          <div className="space-y-1 text-[#99907C]">
            {screenAnalysis.recommendations.map((rec, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <Sparkles className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                <span>{rec}</span>
              </div>
            ))}
          </div>

          {screenAnalysis.suggestedPrompt && (
            <div className="pt-1 flex justify-end">
              <button
                onClick={() => handleExecuteDirective(screenAnalysis.suggestedPrompt)}
                className="px-2 py-0.5 rounded border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 text-amber-400 text-[8px] font-bold tracking-wider uppercase flex items-center gap-1 cursor-pointer transition-all"
              >
                <span>Recommended: "{screenAnalysis.suggestedPrompt}"</span>
                <ArrowRight className="w-3 h-3 text-amber-500" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---------------- 2. HOLOGRAPHIC VISUALIZER & STATUS PANEL ---------------- */}
      <div className="fantasy-card p-4 flex flex-col items-center justify-center relative min-h-[200px]">
        <JarvisArcReactor
          state={
            assistantState === 'thinking' || assistantState === 'executing'
              ? 'processing'
              : assistantState === 'speaking'
              ? 'speaking'
              : assistantState === 'listening'
              ? 'listening'
              : 'idle'
          }
          audioLevel={audioLevel}
        />

        <div className="w-full max-w-sm p-3 rounded-lg bg-black/80 border border-slate-800 text-center space-y-1.5 mt-3 shadow-inner">
          <div className="flex items-center justify-center gap-2 text-[9px] uppercase font-black tracking-widest text-amber-500">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
            <span>
              {assistantState === 'thinking'
                ? '⚡ INTENT IDENTIFICATION'
                : assistantState === 'executing'
                ? '⚙️ EXECUTING SCHEDULING INTERFACE'
                : assistantState === 'speaking'
                ? '🔊 VOCAL SYNTHESIS MATRIX'
                : assistantState === 'listening'
                ? '🔴 SENSORS ACTIVE'
                : '● INTERFACE ARMED'}
            </span>
          </div>

          <p className="text-[11px] text-[#E2E8F0] font-body leading-relaxed max-h-16 overflow-y-auto italic font-medium">
            "{liveText || lastAssistantMsg?.content || 'Awaiting input command.'}"
          </p>

          <div className="text-[8px] text-[#99907C] flex items-center justify-center gap-1.5 pt-1 border-t border-slate-800/60 uppercase tracking-wider font-semibold">
            <Radio className="w-3 h-3 text-amber-500 animate-pulse" />
            <span>{micStatus}</span>
          </div>
        </div>
      </div>

      {/* ---------------- 3. CONVERSATION LOG AREA ---------------- */}
      <div className="p-4 rounded-lg bg-[#0C0F18]/90 border border-slate-800 flex flex-col space-y-3 max-h-[300px] overflow-y-auto font-body text-xs">
        <div className="flex items-center justify-between text-[9px] font-technical text-[#94A3B8] pb-1.5 border-b border-slate-800 uppercase tracking-widest font-black">
          <span className="flex items-center gap-1.5 text-amber-500 font-bold">
            <Terminal className="w-3.5 h-3.5 text-amber-500" />
            DIRECTIVE STREAM INDEX
          </span>
          <span>{messages.length} INDEXED</span>
        </div>

        <div className="space-y-3">
          {messages.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col space-y-1 p-3 rounded-lg max-w-[90%] transition-all ${
                item.role === 'user'
                  ? 'ml-auto bg-amber-500/5 border border-amber-500/20 text-[#E2E8F0] shadow-sm'
                  : 'mr-auto bg-[#121620] border border-slate-800 text-[#E2E8F0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[8px] font-technical opacity-75">
                <span className="font-bold uppercase tracking-widest text-amber-500">{item.role === 'user' ? 'HUNTER' : 'MATRIX RESPONSE'}</span>
                <span>{item.timestamp}</span>
              </div>

              <p className="leading-relaxed text-[11px]">{item.content}</p>

              {item.sources && item.sources.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 space-y-1.5 text-[9px] font-technical">
                  <div className="text-amber-500 font-bold uppercase tracking-wider flex items-center gap-1">
                    <Radio className="w-3 h-3 text-amber-500 animate-pulse" />
                    <span>VERIFIED WEB DATABASES ({item.sources.length})</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {item.sources.map((src: any, srcIdx: number) => (
                      <a
                        key={srcIdx}
                        href={src.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded bg-[#0D0E13] border border-slate-800/60 hover:border-amber-500/40 flex flex-col space-y-0.5 transition-all cursor-pointer text-left"
                      >
                        <div className="flex items-center justify-between text-[#E2E8F0] font-bold">
                          <span className="truncate max-w-[180px]">{src.title}</span>
                          <span className="px-1 py-0.2 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[7px] tracking-wider uppercase shrink-0">
                            {src.sourceName || 'LINK'}
                          </span>
                        </div>
                        <p className="text-[9px] text-[#94A3B8] leading-snug line-clamp-1">{src.description}</p>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {item.toolResults && item.toolResults.length > 0 && (
                <div className="pt-2 space-y-1 border-t border-slate-800 font-technical text-[9px]">
                  {item.toolResults.map((tr, idx) => (
                    <div key={idx} className="text-emerald-400 flex items-center gap-1.5 font-bold tracking-wider">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span>{tr.resultSummary.toUpperCase()}</span>
                    </div>
                  ))}
                </div>
              )}

              {item.pendingConfirmation && (
                <div className="mt-2 p-2.5 rounded bg-amber-950/20 border border-amber-500/25 flex flex-col space-y-2 text-amber-300 font-technical">
                  <div className="flex items-center gap-1.5 text-[9px] font-bold text-amber-400 uppercase tracking-widest">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>MUTATION INTENT CONFIRMATION</span>
                  </div>
                  <p className="text-[10px] text-[#E2E8F0] font-body leading-snug">{item.pendingConfirmation.promptText}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => assistantCore.confirmPendingAction()}
                      className="flex-1 py-1 rounded bg-amber-600 hover:bg-amber-500 text-[#3C2F00] font-display font-bold text-[9px] tracking-widest uppercase transition-all cursor-pointer shadow-md"
                    >
                      CONFIRM
                    </button>
                    <button
                      onClick={() => assistantCore.cancelPendingAction()}
                      className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-display font-bold text-[9px] tracking-widest uppercase transition-all cursor-pointer"
                    >
                      CANCEL
                    </button>
                  </div>
                </div>
              )}

              {item.role === 'assistant' && !item.pendingConfirmation && (
                <div className="pt-1 flex justify-end">
                  <button
                    onClick={() => handleReplayMessage(item.content)}
                    className="text-[8px] font-technical uppercase text-amber-500/90 hover:text-amber-400 flex items-center gap-1 cursor-pointer tracking-wider"
                  >
                    <Volume2 className="w-3 h-3" /> Replay Speech
                  </button>
                </div>
              )}
            </div>
          ))}
          <div ref={chatBottomRef} />
        </div>
      </div>

      {/* ---------------- 4. CONTEXT-AWARE QUICK DIRECTIVE CHIPS ---------------- */}
      <div className="p-3 rounded-lg bg-[#0D0E13] border border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between text-[9px] text-[#99907C] font-bold uppercase tracking-widest">
          <span className="flex items-center gap-1 text-amber-500 font-semibold">
            <Sparkles className="w-3 h-3 text-amber-500" />
            CHAMBER CONTEXTUAL QUICK DIRECTIVES
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
          {currentChips.map((chip, idx) => (
            <button
              key={idx}
              onClick={() => handleExecuteDirective(chip)}
              className="px-2.5 py-1.5 rounded bg-[#121620] hover:bg-[#1A1F2D] border border-slate-800 hover:border-amber-500/40 text-[#E2E8F0] text-[9px] font-technical whitespace-nowrap cursor-pointer transition-all flex items-center gap-1"
            >
              <span>{chip}</span>
              <ArrowRight className="w-3 h-3 text-amber-500" />
            </button>
          ))}
        </div>
      </div>

      {/* ---------------- 5. BOTTOM CONTROLS & INPUT BAR ---------------- */}
      <div className="p-3 rounded-xl bg-[#090A0F]/95 border border-slate-800 flex flex-col space-y-2 shadow-xl">
        <div className="flex items-center gap-2">
          {/* Push-to-Talk and Mic toggle */}
          <div className="flex items-center gap-1.5">
            {/* Toggle Mic Button */}
            <button
              onClick={toggleVoiceRecording}
              className={`px-3 py-2 rounded-lg border font-display text-[9px] tracking-widest uppercase transition-all cursor-pointer flex items-center gap-1 ${
                isListeningRef.current && !isPushToTalkingRef.current
                  ? 'bg-rose-950 text-rose-400 border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.3)]'
                  : 'bg-[#121620] border-slate-800 text-slate-300 hover:text-[#E3E1E9]'
              }`}
              title="Toggle continuous mic speech recognition"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>
                {isListeningRef.current && !isPushToTalkingRef.current ? 'ACTIVE' : 'MIC'}
              </span>
            </button>

            {/* Hold to Speak Push-To-Talk Button */}
            <button
              onMouseDown={handlePushToTalkStart}
              onMouseUp={handlePushToTalkEnd}
              onMouseLeave={handlePushToTalkEnd}
              onTouchStart={handlePushToTalkStart}
              onTouchEnd={handlePushToTalkEnd}
              className={`px-3 py-2 rounded-lg border font-display text-[9px] tracking-widest uppercase transition-all cursor-pointer flex items-center gap-1 select-none ${
                isPushToTalkingRef.current
                  ? 'bg-rose-950 text-rose-400 border-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.4)] scale-98'
                  : 'bg-[#121620] border-slate-800 text-slate-300 hover:text-[#E3E1E9]'
              }`}
              title="Hold to speak, release to submit"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>PTT</span>
            </button>
          </div>

          {/* Stop Speaking / Cancel Button */}
          {(assistantState === 'speaking' || assistantState === 'thinking' || assistantState === 'executing') && (
            <button
              onClick={handleCancelResponse}
              className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-900 text-rose-300 hover:bg-rose-900 cursor-pointer flex items-center gap-1 transition-all"
              title="Abort Matrix Response"
            >
              <Square className="w-3.5 h-3.5 fill-rose-300" />
              <span className="text-[9px] font-display font-bold tracking-widest uppercase">ABORT</span>
            </button>
          )}

          {/* Text Input */}
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && textInput.trim()) {
                handleExecuteDirective(textInput.trim());
              }
            }}
            placeholder="Type or speak a command..."
            className="flex-1 px-3 py-2 rounded-lg bg-black/60 border border-slate-800 text-[#E2E8F0] text-xs font-body focus:outline-none focus:border-amber-500 placeholder:text-[#6B6A72]"
          />

          {/* Send Button */}
          <button
            onClick={() => {
              if (textInput.trim()) {
                handleExecuteDirective(textInput.trim());
              }
            }}
            disabled={!textInput.trim()}
            className={`p-2 rounded-lg font-bold transition-all cursor-pointer ${
              textInput.trim()
                ? 'bg-amber-500 text-[#3C2F00] hover:bg-amber-400 shadow-[0_0_8px_rgba(212,175,55,0.3)]'
                : 'bg-[#1E1F25] text-[#6B6A72] border border-slate-800/40 cursor-not-allowed'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

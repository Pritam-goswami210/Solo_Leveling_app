import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Power,
  Zap,
  CheckCircle2,
  Cpu,
  Radio,
  Send,
  Sparkles,
  Terminal,
  Settings2,
  RotateCcw,
  Square,
  Play,
  Languages,
  MessageSquare,
  Activity,
  SlidersHorizontal,
  XCircle,
  Wrench,
  AlertTriangle,
} from 'lucide-react';
import { JarvisArcReactor } from './JarvisArcReactor';
import { assistantCore } from '../../services/assistant/AssistantCore';
import { toolRegistry } from '../../services/assistant/ToolRegistry';
import { AssistantState, AssistantMessage } from '../../services/assistant/types';
import { voiceEngine, ORIGINAL_VOICE_PROFILES } from '../../services/voice/VoiceEngine';
import { VoiceProfileId, VoiceSettings } from '../../services/voice/types';

interface SystemAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SystemAssistantModal: React.FC<SystemAssistantModalProps> = ({ isOpen, onClose }) => {
  const systemContext = useSystem();
  const { user } = systemContext;

  // Active View Tab
  const [activeTab, setActiveTab] = useState<'oracle' | 'chat' | 'settings'>('oracle');

  // Assistant State & History
  const [assistantState, setAssistantState] = useState<AssistantState>(assistantCore.getState());
  const [messages, setMessages] = useState<AssistantMessage[]>(assistantCore.getHistory());
  const [liveText, setLiveText] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');
  const [audioLevel, setAudioLevel] = useState<number>(45);
  const [micStatus, setMicStatus] = useState<string>('Mic Ready — Tap or Hold Mic Button');

  // Voice Engine Settings State
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(voiceEngine.getSettings());

  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef<boolean>(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Sync SystemContext with Assistant Core
  useEffect(() => {
    assistantCore.setSystemContext(systemContext);
  }, [systemContext]);

  // Subscribe to Assistant Core State Changes
  useEffect(() => {
    const unsubscribe = assistantCore.subscribeState((state) => {
      setAssistantState(state);
      setMessages(assistantCore.getHistory());
    });
    return () => unsubscribe();
  }, []);

  // Update Voice Settings
  const handleUpdateSettings = (updates: Partial<VoiceSettings>) => {
    const next = { ...voiceSettings, ...updates };
    setVoiceSettings(next);
    voiceEngine.updateSettings(updates);
  };

  // Stop & Cancel Active Assistant Execution / Speech
  const handleCancel = useCallback(() => {
    playSound.tap();
    assistantCore.stopAndCancel();
    setLiveText('');
  }, []);

  // Replay Speech Message
  const handleReplayMessage = useCallback((content: string) => {
    playSound.tap();
    voiceEngine.speak(content, { intent: 'casual' });
  }, []);

  // Power Down Assistant
  const handlePowerDown = useCallback(() => {
    assistantCore.stopAndCancel();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    onClose();
  }, [onClose]);

  // Process User Directive via Assistant Core Pipeline
  const handleExecuteDirective = useCallback(
    async (userInput: string) => {
      const clean = userInput.trim();
      if (!clean) return;

      playSound.tap();
      setTextInput('');
      setLiveText(clean);

      await assistantCore.processUserInput(clean, {
        onPartialText: (txt) => setLiveText(txt),
        onToolExecute: (name, summary) => {
          setLiveText(`[Executing ${name}] ${summary}`);
        },
        onComplete: () => {
          setMessages(assistantCore.getHistory());
        },
      });
    },
    []
  );

  // Microphone Audio Analyser for Visualizer
  const requestMicStream = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        setMicStatus('🟢 Microphone Active & Synchronized');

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
      setMicStatus('⚠️ Tap Mic button to allow audio access');
      return null;
    }
    return null;
  };

  // Toggle Voice Capture
  const toggleVoiceRecording = async () => {
    playSound.tap();

    if (assistantState === 'speaking' || assistantState === 'thinking') {
      handleCancel();
      return;
    }

    await requestMicStream();

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        if (recognitionRef.current && isListeningRef.current) {
          recognitionRef.current.stop();
          isListeningRef.current = false;
          setMicStatus('Mic Ready — Tap to speak');
          return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = voiceSettings.conversationMode === 'continuous';
        recognition.interimResults = true;
        recognition.lang =
          voiceSettings.language === 'hi-IN'
            ? 'hi-IN'
            : voiceSettings.language === 'en-US'
            ? 'en-US'
            : 'en-US';

        recognition.onstart = () => {
          isListeningRef.current = true;
          setMicStatus('🔴 Listening... Speak clearly now');
        };

        recognition.onresult = (event: any) => {
          if (voiceEngine.isSpeaking()) {
            voiceEngine.stop();
          }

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

          if (finalTranscript.trim()) {
            setLiveText(finalTranscript.trim());
            handleExecuteDirective(finalTranscript.trim());
          }
        };

        recognition.onerror = (event: any) => {
          isListeningRef.current = false;
          setMicStatus(`Mic status: ${event.error}. Tap to retry`);
        };

        recognition.onend = () => {
          isListeningRef.current = false;
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (e) {
        console.warn('Speech recognition start notice:', e);
      }
    }
  };

  // Auto Init
  useEffect(() => {
    if (!isOpen) return;

    requestMicStream();

    return () => {
      assistantCore.stopAndCancel();
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const quickDirectives = [
    'Mark Physics complete.',
    'Kal mera workout 7 baje kar dena.',
    'What do I have today?',
    'What is my current XP?',
    'Start a 25m focus sprint.',
    'Analyze my progress this week.',
    'Turn off.',
  ];

  const lastAssistantMsg = [...messages].reverse().find(m => m.role === 'assistant');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-xl animate-in fade-in duration-300 select-none">
      <div className="relative w-full max-w-lg h-[92vh] max-h-[820px] flex flex-col rounded-3xl bg-gradient-to-b from-[#0D0E13] via-[#050b1a] to-[#02040a] border border-cyan-500/50 shadow-[0_0_60px_rgba(6,182,212,0.35)] overflow-hidden text-left font-technical">
        {/* HOLOGRAPHIC SCANLINE EFFECT */}
        <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(6,182,212,0.03)_1px,transparent_1px)] bg-[size:100%_4px] z-10" />

        {/* ---------------- 1. TOP TELEMETRY HUD HEADER & TAB NAV ---------------- */}
        <div className="p-3.5 border-b border-cyan-500/30 bg-slate-950/90 flex items-center justify-between shrink-0 relative z-20">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-cyan-950/80 border border-cyan-400 flex items-center justify-center shadow-[0_0_16px_rgba(6,182,212,0.4)]">
              <Zap className="w-5 h-5 text-cyan-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-display font-black text-[#E3E1E9] tracking-widest uppercase">
                  ASSISTANT CORE HUD
                </h3>
                <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-[8px] font-bold text-cyan-400 border border-cyan-500/30 uppercase">
                  {assistantState}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[9px] text-cyan-300/80 font-technical">
                <span>USER: {user.name.toUpperCase()} (LV.{user.level})</span>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 bg-black/60 p-1 rounded-2xl border border-[#292A2F]">
            <button
              onClick={() => {
                playSound.tap();
                setActiveTab('oracle');
              }}
              className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activeTab === 'oracle'
                  ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                  : 'text-[#99907C] hover:text-[#E3E1E9]'
              }`}
            >
              <Activity className="w-3 h-3" />
              <span>Core</span>
            </button>

            <button
              onClick={() => {
                playSound.tap();
                setActiveTab('chat');
              }}
              className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activeTab === 'chat'
                  ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                  : 'text-[#99907C] hover:text-[#E3E1E9]'
              }`}
            >
              <MessageSquare className="w-3 h-3" />
              <span>History</span>
            </button>

            <button
              onClick={() => {
                playSound.tap();
                setActiveTab('settings');
              }}
              className={`px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                activeTab === 'settings'
                  ? 'bg-[#D4AF37] text-[#3C2F00] shadow-sm'
                  : 'text-[#99907C] hover:text-[#E3E1E9]'
              }`}
            >
              <Settings2 className="w-3 h-3" />
              <span>Voice</span>
            </button>

            {/* Power Off */}
            <button
              onClick={handlePowerDown}
              className="p-1.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 hover:bg-red-900 cursor-pointer ml-1"
              title="Deactivate Assistant"
            >
              <Power className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* ---------------- 2. MAIN BODY CONTENT TABS ---------------- */}
        <div className="flex-1 flex flex-col overflow-y-auto relative z-20 p-4 space-y-3">
          {/* TAB 1: CORE ORACLE HUD */}
          {activeTab === 'oracle' && (
            <div className="flex-1 flex flex-col justify-between space-y-3">
              {/* Arc Reactor Center Visualization */}
              <div className="flex-1 flex flex-col items-center justify-center relative min-h-[250px]">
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

                {/* Subtitle Display */}
                <div className="w-full max-w-sm p-4 rounded-2xl bg-black/80 border border-cyan-500/40 backdrop-blur-md shadow-[0_0_24px_rgba(6,182,212,0.25)] text-center space-y-2 mt-2">
                  <span className="text-[9px] font-technical uppercase font-black tracking-widest text-cyan-400 block flex items-center justify-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    {assistantState === 'thinking'
                      ? '⚡ THINKING / UNDERSTANDING...'
                      : assistantState === 'executing'
                      ? '⚙️ EXECUTING SYSTEM TOOL...'
                      : assistantState === 'speaking'
                      ? '🔊 AI SPEAKING'
                      : assistantState === 'listening'
                      ? '🔴 MIC ACTIVE'
                      : '● ASSISTANT READY'}
                  </span>

                  <p className="text-xs text-[#E3E1E9] font-body leading-relaxed max-h-24 overflow-y-auto">
                    "{liveText || lastAssistantMsg?.content || 'I am ready.'}"
                  </p>

                  <div className="text-[9px] font-technical text-cyan-300/80 flex items-center justify-center gap-1.5 pt-1.5 border-t border-[#292A2F]">
                    <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
                    <span>{micStatus}</span>
                  </div>
                </div>
              </div>

              {/* Action Control Bar */}
              <div className="p-3 rounded-2xl bg-cyan-950/40 border border-cyan-500/40 flex items-center justify-between gap-3 shadow-md">
                <button
                  onClick={toggleVoiceRecording}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg ${
                    assistantState === 'listening'
                      ? 'bg-red-500 text-[#E3E1E9] shadow-[0_0_20px_rgba(239,68,68,0.5)] animate-pulse'
                      : assistantState === 'speaking'
                      ? 'bg-amber-500 text-[#3C2F00]'
                      : 'bg-[#D4AF37] hover:bg-[#F2CA50] text-[#3C2F00] shadow-[0_0_16px_rgba(6,182,212,0.4)]'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                  <span>
                    {assistantState === 'speaking'
                      ? 'Tap to Interrupt Speech'
                      : assistantState === 'listening'
                      ? 'Listening... Tap to Stop'
                      : 'Tap Mic to Speak'}
                  </span>
                </button>

                {/* Cancel / Stop Button */}
                {(assistantState === 'speaking' || assistantState === 'thinking' || assistantState === 'executing') && (
                  <button
                    onClick={handleCancel}
                    className="p-3 rounded-xl bg-red-950/80 border border-red-400 text-red-300 hover:bg-red-900 cursor-pointer shadow-sm animate-pulse flex items-center gap-1"
                    title="Stop / Cancel Response"
                  >
                    <Square className="w-4 h-4 fill-red-300" />
                    <span className="text-[10px] font-bold uppercase">STOP</span>
                  </button>
                )}
              </div>

              {/* Registered System Tools Feed */}
              <div className="p-3 rounded-2xl bg-black/60 border border-[#292A2F] space-y-1.5 max-h-28 overflow-y-auto font-technical text-[10px]">
                <div className="flex items-center justify-between text-[#99907C] pb-1 border-b border-[#292A2F]">
                  <span className="uppercase font-bold flex items-center gap-1.5 text-cyan-300">
                    <Wrench className="w-3 h-3 text-cyan-400" />
                    AUTHORITATIVE TOOL REGISTRY
                  </span>
                  <span className="text-[9px] text-cyan-400">
                    {toolRegistry.getToolDefinitions().length} TOOLS REGISTERED
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[9px]">
                  {toolRegistry.getToolDefinitions().map((tool) => (
                    <div key={tool.name} className="px-2 py-1 rounded bg-slate-900/80 border border-[#292A2F] text-slate-300 truncate">
                      <span className="text-cyan-400 font-bold">✓ {tool.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: HISTORY FEED */}
          {activeTab === 'chat' && (
            <div className="flex-1 flex flex-col space-y-3 overflow-hidden">
              <div className="flex-1 overflow-y-auto space-y-2.5 p-2 rounded-2xl bg-black/60 border border-[#292A2F] font-body text-xs">
                {messages.map((item) => (
                  <div
                    key={item.id}
                    className={`flex flex-col space-y-1 p-3 rounded-2xl max-w-[85%] ${
                      item.role === 'user'
                        ? 'ml-auto bg-cyan-950/80 border border-cyan-500/40 text-cyan-100'
                        : 'mr-auto bg-slate-900/90 border border-[#292A2F] text-[#E3E1E9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[9px] font-technical opacity-75">
                      <span className="font-bold uppercase">{item.role === 'user' ? 'YOU' : 'ASSISTANT'}</span>
                      <span>{item.timestamp}</span>
                    </div>
                    <p className="leading-relaxed">{item.content}</p>

                    {item.toolResults && item.toolResults.length > 0 && (
                      <div className="pt-1.5 space-y-1 border-t border-[#292A2F]">
                        {item.toolResults.map((tr, idx) => (
                          <div key={idx} className="text-[10px] text-emerald-300 font-technical flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span>{tr.resultSummary}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.pendingConfirmation && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-amber-950/70 border border-amber-500/50 flex flex-col space-y-2 text-amber-200 font-technical">
                        <div className="flex items-center gap-1 text-[9px] font-bold text-amber-300 uppercase">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <span>CONFIRM DESTRUCTIVE ACTION</span>
                        </div>
                        <p className="text-[11px] text-[#E3E1E9] leading-snug">{item.pendingConfirmation.promptText}</p>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => assistantCore.confirmPendingAction()}
                            className="flex-1 py-1 px-2 rounded bg-red-600 hover:bg-red-500 text-[#E3E1E9] font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>CONFIRM</span>
                          </button>
                          <button
                            onClick={() => assistantCore.cancelPendingAction()}
                            className="flex-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>CANCEL</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: VOICE SETTINGS */}
          {activeTab === 'settings' && (
            <div className="flex-1 flex flex-col space-y-3 font-technical text-xs overflow-y-auto">
              <div className="flex items-center justify-between text-cyan-400 font-bold text-[10px] uppercase pb-2 border-b border-[#292A2F]">
                <span className="flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5" /> VOICE SYNTHESIS CONFIGURATION
                </span>
                <button
                  onClick={() => {
                    voiceEngine.previewVoice(voiceSettings.profileId, voiceSettings.selectedVoiceURI);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-cyan-950 border border-cyan-400/40 text-cyan-300 hover:bg-cyan-900 flex items-center gap-1 cursor-pointer text-[9px]"
                >
                  <Play className="w-2.5 h-2.5 fill-cyan-300" /> Preview Voice
                </button>
              </div>

              {/* Voice Profile Selector */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-300 uppercase font-bold">Voice Personality Profile</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {(Object.keys(ORIGINAL_VOICE_PROFILES) as VoiceProfileId[]).map((id) => {
                    const prof = ORIGINAL_VOICE_PROFILES[id];
                    const isSelected = voiceSettings.profileId === id;
                    return (
                      <button
                        key={id}
                        onClick={() => handleUpdateSettings({ profileId: id })}
                        className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-cyan-950/90 border-cyan-400 text-cyan-100 font-bold shadow-md'
                            : 'bg-[#0D0E13] border-[#292A2F] text-[#99907C] hover:text-[#E3E1E9]'
                        }`}
                      >
                        <div className="truncate text-[11px] text-[#E3E1E9]">{prof.name}</div>
                        <div className="text-[9px] text-[#99907C] mt-0.5 line-clamp-2">{prof.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language & Conversation Mode */}
              <div className="grid grid-cols-2 gap-3 text-[11px] pt-1">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-300 uppercase font-bold flex items-center gap-1">
                    <Languages className="w-3 h-3 text-cyan-400" /> Language
                  </label>
                  <select
                    value={voiceSettings.language}
                    onChange={(e) => handleUpdateSettings({ language: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-[#292A2F] text-[#E3E1E9] text-[11px] font-technical focus:outline-none focus:border-cyan-400"
                  >
                    <option value="auto">Auto-Detect / English</option>
                    <option value="en-US">English (Natural)</option>
                    <option value="hi-IN">Hindi / Hinglish (हिन्दी)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-300 uppercase font-bold">Voice Conversation</label>
                  <select
                    value={voiceSettings.conversationMode}
                    onChange={(e) => handleUpdateSettings({ conversationMode: e.target.value as any })}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-[#292A2F] text-[#E3E1E9] text-[11px] font-technical focus:outline-none focus:border-cyan-400"
                  >
                    <option value="continuous">Continuous Live Mode</option>
                    <option value="push_to_talk">Push to Talk Mode</option>
                  </select>
                </div>
              </div>

              {/* Sliders: Speaking Speed & Volume */}
              <div className="grid grid-cols-2 gap-3 text-[11px] pt-1">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-300">
                    <span>Speaking Speed:</span>
                    <span className="text-cyan-300 font-bold">{voiceSettings.speakingSpeed.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.8"
                    max="1.3"
                    step="0.05"
                    value={voiceSettings.speakingSpeed}
                    onChange={(e) => handleUpdateSettings({ speakingSpeed: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-300">
                    <span>Volume:</span>
                    <span className="text-cyan-300 font-bold">{Math.round(voiceSettings.volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={voiceSettings.volume}
                    onChange={(e) => handleUpdateSettings({ volume: parseFloat(e.target.value) })}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* Auto Speak Toggle */}
              <div className="p-3 rounded-2xl bg-black/60 border border-[#292A2F] flex items-center justify-between">
                <div>
                  <span className="text-[#E3E1E9] font-bold text-xs block">Vocal Auto-Speak</span>
                  <span className="text-[9px] text-[#99907C]">Speak AI responses automatically via voice engine</span>
                </div>
                <input
                  type="checkbox"
                  checked={voiceSettings.autoSpeak}
                  onChange={(e) => handleUpdateSettings({ autoSpeak: e.target.checked })}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* ---------------- 3. QUICK VOICE DIRECTIVES CHIPS ---------------- */}
        <div className="px-3 py-2 border-t border-[#292A2F] bg-black/70 overflow-x-auto flex gap-1.5 scrollbar-none shrink-0 relative z-20">
          {quickDirectives.map((chip, idx) => (
            <button
              key={idx}
              onClick={() => handleExecuteDirective(chip)}
              className="px-2.5 py-1.5 rounded-xl bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-500/30 hover:border-cyan-400 text-cyan-200 text-[10px] font-bold whitespace-nowrap cursor-pointer transition-all shadow-sm flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3 text-cyan-400" />
              <span>{chip}</span>
            </button>
          ))}
        </div>

        {/* ---------------- 4. BOTTOM INPUT BAR ---------------- */}
        <div className="p-3 border-t border-cyan-500/30 bg-slate-950/90 flex items-center gap-2 shrink-0 relative z-20">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && textInput.trim()) {
                handleExecuteDirective(textInput.trim());
              }
            }}
            placeholder="Type or speak in English or Hindi..."
            className="flex-1 px-3 py-2.5 rounded-xl bg-black/60 border border-[#292A2F] text-[#E3E1E9] text-xs font-body focus:outline-none focus:border-cyan-400 placeholder:text-[#99907C]"
          />

          <button
            onClick={() => {
              if (textInput.trim()) {
                handleExecuteDirective(textInput.trim());
              }
            }}
            disabled={!textInput.trim()}
            className={`p-2.5 rounded-xl font-bold transition-all cursor-pointer ${
              textInput.trim()
                ? 'bg-[#D4AF37] text-[#3C2F00] hover:bg-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                : 'bg-[#1E1F25] text-[#6B6A72] border border-[#292A2F] cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

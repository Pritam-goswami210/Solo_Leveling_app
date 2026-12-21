import React, { useState, useEffect } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  ArrowLeft,
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  Brain,
  AlertTriangle,
  Zap,
  Hourglass,
  Infinity as InfinityIcon,
  ChevronLeft,
  Shield,
} from 'lucide-react';

/** Temporal Matrix presets from the Focus Chamber protocol. */
const DURATION_PRESETS = [
  { mins: 15, label: 'Quick Flurry' },
  { mins: 25, label: 'Pomodoro Run' },
  { mins: 50, label: 'Deep Gauntlet' },
  { mins: 90, label: 'Transcendence' },
];

const AMBIENT_CHANNELS = ['Void Silence', 'Ancient Rain', 'Dungeon Drone'];

/**
 * SCREEN — FOCUS CHAMBER
 * Reference: stitch_the_system_gamified_productivity / focus_chamber
 */
export const StudyScreen: React.FC = () => {
  const { study, logStudySession, setActiveScreen } = useSystem();
  const [durationMins, setDurationMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [subject, setSubject] = useState('Physics');
  const [goal, setGoal] = useState('Deep Neural Weights Synthesis & Loss Optimization');
  const [notes, setNotes] = useState('');
  const [ambient, setAmbient] = useState(AMBIENT_CHANNELS[0]);

  const totalSeconds = mode === 'break' ? 5 * 60 : durationMins * 60;

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isRunning && secondsLeft > 0) {
      timer = setInterval(() => setSecondsLeft(prev => prev - 1), 1000);
    } else if (isRunning && secondsLeft === 0) {
      playSound.timerComplete();
      if (mode === 'focus') {
        logStudySession(subject, durationMins, goal, notes);
        setMode('break');
        setSecondsLeft(5 * 60);
      } else {
        setMode('focus');
        setSecondsLeft(durationMins * 60);
      }
      setIsRunning(false);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRunning, secondsLeft, mode, subject, durationMins, goal, notes, logStudySession]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const progress = totalSeconds > 0 ? secondsLeft / totalSeconds : 0;
  const RADIUS = 108;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

  const sessions = study.sessions || [];

  // Resonance streak: consecutive calendar days that have at least one session.
  const sessionStreak = (() => {
    if (sessions.length === 0) return 0;
    const days = new Set(sessions.map(s => s.dateStr));
    let streak = 0;
    const cursor = new Date();
    for (;;) {
      const key = cursor.toLocaleDateString('en-CA');
      if (!days.has(key)) {
        // Today may simply have no session yet; only stop counting once we
        // run out of consecutive recorded days.
        if (streak === 0 && key === new Date().toLocaleDateString('en-CA')) {
          cursor.setDate(cursor.getDate() - 1);
          continue;
        }
        break;
      }
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  })();

  // Total chamber time across every logged session.
  const totalHours = Math.round(
    (sessions.reduce((sum, s) => sum + (s.durationMins || 0), 0) / 60) * 10
  ) / 10;

  const selectDuration = (mins: number) => {
    playSound.tap();
    setDurationMins(mins);
    setMode('focus');
    setIsRunning(false);
    setSecondsLeft(mins * 60);
  };

  return (
    <div className="w-full px-4 pt-2 pb-6 flex flex-col gap-4 text-left animate-sys-fade select-none max-w-md mx-auto">
      {/* ---------- PROTOCOL HEADER ---------- */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] animate-pulse shrink-0" />
          <span className="sys-tag sys-tag-primary truncate">[PROTOCOL // DEEP ISOLATION]</span>
        </div>
        <div className="flex items-center gap-1 bg-[#292A2F] px-2.5 py-1.5 rounded-lg shrink-0">
          <ChevronLeft className="w-3.5 h-3.5 text-[#F2CA50]" />
          <span className="sys-tag sys-tag-primary font-bold">Sanctuary Shield: Active</span>
        </div>
      </div>

      {/* ---------- ACTIVE ENGAGEMENT ---------- */}
      <div className="flex items-center justify-between gap-2 bg-[#1E1F25] rounded-xl px-4 py-3 border border-[#292A2F]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0D0E13] flex items-center justify-center text-[#F2CA50] shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="sys-tag">Active Engagement</span>
            <span className="text-[13px] font-body font-semibold text-on-surface truncate">
              {goal || 'Deep Focus Protocol'}
            </span>
          </div>
        </div>
        <span className="sys-tag sys-tag-primary bg-[#F2CA50]/15 px-2 py-1 rounded shrink-0">+60 EXP</span>
      </div>

      {/* ---------- TIMER RING ---------- */}
      <div className="relative flex items-center justify-center py-4">
        <div className="relative w-[280px] h-[280px] flex items-center justify-center">
          {/* Rune tick marks at the cardinal points */}
          <span className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#F2CA50] shadow-[0_0_8px_rgba(242,202,80,0.7)]" />
          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#F2CA50] shadow-[0_0_8px_rgba(242,202,80,0.7)]" />
          <span className="absolute left-0 top-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-[#F2CA50] shadow-[0_0_8px_rgba(242,202,80,0.7)]" />
          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-[#F2CA50] shadow-[0_0_8px_rgba(242,202,80,0.7)]" />

          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 240 240">
            <circle cx="120" cy="120" r={RADIUS} fill="none" stroke="#292A2F" strokeWidth="4" />
            <circle
              cx="120"
              cy="120"
              r="96"
              fill="none"
              stroke="#34343A"
              strokeDasharray="3 6"
              strokeWidth="1"
            />
            <circle
              cx="120"
              cy="120"
              r={RADIUS}
              fill="none"
              stroke="#F2CA50"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
              strokeLinecap="round"
              strokeWidth="5"
              transform="rotate(-90 120 120)"
              style={{
                filter: 'drop-shadow(0 0 10px rgba(242,202,80,0.45))',
                transition: 'stroke-dashoffset 1s linear',
              }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
            <div className="flex items-center gap-1 mb-1">
              <InfinityIcon className="w-3.5 h-3.5 text-[#F2CA50]" />
              <span className="sys-tag sys-tag-primary">Concentration Mana</span>
            </div>
            <span
              className="font-display text-[52px] leading-none font-bold text-[#F2CA50]"
              style={{ textShadow: '0 0 16px rgba(242,202,80,0.35)' }}
            >
              {formatTime(secondsLeft)}
            </span>
            <span className="sys-tag mt-2 text-on-surface">
              Intensity: {Math.round(progress * 100)}%
            </span>
            <span className="sys-tag text-[#93D7FF] mt-0.5 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#93D7FF]" />
              {mode === 'break' ? 'Recharge Interval' : 'Flow Resonance Optimal'}
            </span>
          </div>
        </div>
      </div>

      {/* ---------- TEMPORAL MATRIX (DURATION) ---------- */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="sys-tag tracking-[0.15em]">Temporal Matrix (Duration)</span>
          <span className="sys-tag sys-tag-primary font-bold">
            {mode === 'break' ? 'Recharge Phase' : `Rank ${['I', 'II', 'III', 'IV'][DURATION_PRESETS.findIndex(p => p.mins === durationMins)] || 'IV'} Trial`}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {DURATION_PRESETS.map(p => {
            const isActive = durationMins === p.mins && mode === 'focus';
            return (
              <button
                key={p.mins}
                onClick={() => selectDuration(p.mins)}
                className={`text-left p-3 rounded-lg border transition-all cursor-pointer active:scale-[0.98] ${
                  isActive
                    ? 'bg-[#1E1F25] border-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.25)]'
                    : 'bg-[#1A1B21] border-[#292A2F] hover:border-[#4D4635]'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`font-display text-xl leading-none ${isActive ? 'text-[#F2CA50]' : 'text-on-surface'}`}
                  >
                    {p.mins} MIN
                  </span>
                  {isActive && <Zap className="w-3.5 h-3.5 text-[#F2CA50]" />}
                </div>
                <span className={`sys-tag block mt-1 ${isActive ? 'text-[#F2CA50]' : ''}`}>{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------- SPELLCRAFT FOCUS INTENT ---------- */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <Brain className="w-3.5 h-3.5 text-[#F2CA50]" />
          <span className="sys-tag tracking-[0.15em]">Spellcraft Focus Intent</span>
        </div>
        <div className="flex items-center gap-2 bg-[#0D0E13] border border-[#292A2F] rounded-lg px-3 py-2.5 focus-within:border-[#D4AF37] transition-colors chamfer-input">
          <input
            type="text"
            value={goal}
            onChange={e => setGoal(e.target.value)}
            placeholder="Name your concentration target..."
            className="flex-1 bg-transparent text-[13px] font-body text-on-surface placeholder:text-[#6B6A72] focus:outline-none min-w-0"
          />
          <span className="sys-tag text-[#F2CA50] shrink-0">+2 INT</span>
        </div>
      </div>

      {/* ---------- AMBIENT MANA RESONANCE ---------- */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5">
          <Hourglass className="w-3.5 h-3.5 text-[#93D7FF]" />
          <span className="sys-tag tracking-[0.15em]">Ambient Mana Resonance</span>
        </div>
        <div className="flex gap-1.5">
          {AMBIENT_CHANNELS.map(ch => (
            <button
              key={ch}
              onClick={() => {
                playSound.tap();
                setAmbient(ch);
              }}
              className={`sys-tag px-2.5 py-1.5 rounded-md border transition-all cursor-pointer ${
                ambient === ch
                  ? 'border-[#D4AF37] bg-[#1E1F25] text-[#F2CA50] font-bold'
                  : 'border-[#292A2F] bg-[#1A1B21] hover:border-[#4D4635]'
              }`}
            >
              {ambient === ch && <span className="w-1.5 h-1.5 rounded-full bg-[#F2CA50] inline-block mr-1.5 animate-pulse" />}
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* ---------- COMMENCE PROTOCOL ---------- */}
      <button
        onClick={() => {
          playSound.timerTick();
          setIsRunning(!isRunning);
        }}
        className="w-full py-4 rounded-lg bg-[#D4AF37] text-[#3C2F00] font-display text-lg tracking-[0.12em] uppercase flex items-center justify-center gap-2.5 shadow-[0_0_24px_rgba(212,175,55,0.4)] hover:bg-[#F2CA50] active:scale-[0.99] transition-all cursor-pointer"
      >
        {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        <span>{isRunning ? 'Suspend Protocol' : 'Commence Protocol'}</span>
      </button>

      <div className="flex gap-2">
        <button
          onClick={() => {
            playSound.tap();
            setIsRunning(false);
            setMode(mode);
            setSecondsLeft(totalSeconds);
          }}
          className="flex-1 py-2.5 rounded-lg bg-[#1A1B21] border border-[#292A2F] hover:border-[#4D4635] sys-tag font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#F2CA50]" />
          Reset Ring
        </button>
        <button
          onClick={() => {
            playSound.tap();
            setMode('break');
            setIsRunning(false);
            setSecondsLeft(5 * 60);
          }}
          className="flex-1 py-2.5 rounded-lg bg-[#1A1B21] border border-[#292A2F] hover:border-[#4D4635] sys-tag font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Shield className="w-3.5 h-3.5 text-[#93D7FF]" />
          Enter Recharge
        </button>
      </div>

      {/* ---------- WARNING PANEL ---------- */}
      <div className="p-4 rounded-lg bg-[#2A1015] border border-[#93000A] text-[#FFB4AB] flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="text-[13px] font-body leading-relaxed">
          <strong className="font-technical uppercase tracking-wider">Warning:</strong> Deserters incur severe penalty.
          Abandoning an active focus session drains <strong className="text-[#F2CA50]">-15 EXP</strong> and damages your
          Hunter Discipline coefficient.
        </p>
      </div>

      {/* ---------- CHAMBER TELEMETRY ---------- */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-3 rounded-lg bg-[#1A1B21] border border-[#292A2F] flex items-center gap-3">
          <Zap className="w-5 h-5 text-[#F2CA50] shrink-0" />
          <div className="min-w-0">
            <span className="sys-tag leading-tight block">Resonance Streak</span>
            <span className="font-technical text-xl font-bold text-[#F2CA50]">{sessionStreak} Days</span>
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#1A1B21] border border-[#292A2F] flex items-center gap-3">
          <Hourglass className="w-5 h-5 text-[#E3C46B] shrink-0" />
          <div className="min-w-0">
            <span className="sys-tag leading-tight block">Chamber Time</span>
            <span className="font-technical text-xl font-bold text-[#E3C46B]">{totalHours} Hrs</span>
          </div>
        </div>
      </div>

      {/* ---------- SESSION DETAILS & CLAIM ---------- */}
      <div className="rounded-xl bg-[#1E1F25] border border-[#292A2F] space-y-4 p-4">
        <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
          <span className="flex items-center gap-2 sys-tag sys-tag-primary font-bold">
            <BookOpen className="w-4 h-4" />
            <span>Session Ledger</span>
          </span>
          <span className="sys-tag text-[#E3C46B]">+60 XP · +1 INT · +1 FOC</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="sys-tag block mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={e => setSubject(e.target.value)}
              className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-lg px-3 py-2 text-[13px] font-body text-on-surface focus:outline-none focus:border-[#D4AF37] transition-colors"
              placeholder="e.g. Physics"
            />
          </div>
          <div>
            <label className="sys-tag block mb-1">Duration (Min)</label>
            <input
              type="number"
              min="5"
              max="360"
              value={durationMins}
              onChange={e => {
                const val = Number(e.target.value);
                if (Number.isNaN(val)) return;
                setDurationMins(val);
                setSecondsLeft(val * 60);
              }}
              className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-lg px-3 py-2 text-[13px] font-technical text-on-surface focus:outline-none focus:border-[#D4AF37] transition-colors"
            />
          </div>
        </div>

        <div>
          <label className="sys-tag block mb-1">Session Notes</label>
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={2}
            className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-lg px-3 py-2 text-[13px] font-body text-on-surface focus:outline-none focus:border-[#D4AF37] resize-none transition-colors"
            placeholder="Record takeaways, formulas, or solved problems..."
          />
        </div>

        <button
          onClick={e => {
            logStudySession(subject, durationMins, goal, notes, e);
            playSound.questComplete();
          }}
          className="w-full py-3 rounded-lg bg-[#1A1B21] border border-[#D4AF37] text-[#F2CA50] sys-tag font-bold tracking-[0.12em] hover:bg-[#D4AF37] hover:text-[#3C2F00] transition-all cursor-pointer"
        >
          [ Complete Session &amp; Claim Rewards ]
        </button>
      </div>

      {/* ---------- CHRONO ARCHIVE ---------- */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="sys-tag tracking-[0.15em]">Chrono Archive</span>
          <span className="sys-tag">{sessions.length} Sessions Logged</span>
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 text-center sys-tag text-[#99907C] bg-[#1A1B21] rounded-lg border border-[#292A2F]">
            No focus sessions recorded yet.
          </div>
        ) : (
          sessions.map((s: any) => (
            <div key={s.id} className="p-4 rounded-lg bg-[#1A1B21] border border-[#292A2F] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-body font-semibold text-on-surface truncate">{s.subject}</span>
                <span className="sys-tag sys-tag-primary font-bold shrink-0">+{s.expGained} EXP</span>
              </div>
              <div className="sys-tag flex items-center gap-2">
                <span>{s.durationMins} min</span>
                <span className="w-1 h-1 rounded-full bg-outline" />
                <span>{s.dateStr}</span>
              </div>
              <p className="text-[13px] font-body text-[#D0C5AF] mt-1">
                <strong className="text-on-surface">Intent:</strong> {s.goal}
              </p>
              {s.notes && <p className="text-[12px] font-body text-[#99907C] italic pt-0.5">"{s.notes}"</p>}
            </div>
          ))
        )}
      </div>

      {/* Back to gate */}
      <button
        onClick={() => {
          playSound.tap();
          setActiveScreen('home');
        }}
        className="flex items-center gap-1.5 sys-tag text-[#99907C] hover:text-[#F2CA50] transition-colors cursor-pointer self-start"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Return to System Root
      </button>
    </div>
  );
};
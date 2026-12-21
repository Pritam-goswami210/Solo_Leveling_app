import React, { useState, useEffect } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { DetailedExerciseLog, PersonalRecord, WorkoutHistoryEntry } from '../../types/system';
import {
  ArrowLeft,
  Dumbbell,
  Flame,
  Clock,
  Award,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Plus,
  Trash2,
  Activity,
  History,
  TrendingUp,
  MapPin,
  FileText,
} from 'lucide-react';

export const WorkoutScreen: React.FC = () => {
  const { workout, completeWorkout, logCustomWorkoutSession, setActiveScreen } = useSystem();
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [activeTab, setActiveTab] = useState<'logger' | 'history' | 'prs'>('logger');

  // New Workout Form State
  const [sessionTitle, setSessionTitle] = useState('Full Body Strength & Conditioning');
  const [durationMins, setDurationMins] = useState(45);
  const [sessionNotes, setSessionNotes] = useState('');
  const [exercisesList, setExercisesList] = useState<DetailedExerciseLog[]>([
    { id: 'ex-1', name: 'Bench Press', type: 'strength', sets: 3, reps: 10, weightKg: 60 },
    { id: 'ex-2', name: 'Squat', type: 'strength', sets: 3, reps: 10, weightKg: 80 },
    { id: 'ex-3', name: 'Push-ups', type: 'bodyweight', sets: 3, reps: 20 },
    { id: 'ex-4', name: 'Running', type: 'cardio', durationMins: 15, distanceKm: 2.5 },
  ]);

  // Selected exercise type for adding new item
  const [newExName, setNewExName] = useState('Deadlift');
  const [newExType, setNewExType] = useState<'strength' | 'bodyweight' | 'cardio'>('strength');
  const [newSets, setNewSets] = useState(3);
  const [newReps, setNewReps] = useState(10);
  const [newWeight, setNewWeight] = useState(70);
  const [newDuration, setNewDuration] = useState(15);
  const [newDistance, setNewDistance] = useState(2);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setStopwatchSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleToggleTimer = () => {
    playSound.timerTick();
    setIsTimerRunning(!isTimerRunning);
  };

  const handleResetTimer = () => {
    playSound.tap();
    setIsTimerRunning(false);
    setStopwatchSeconds(0);
  };

  const handleAddExerciseToSession = () => {
    playSound.tap();
    const item: DetailedExerciseLog = {
      id: 'ex-' + Date.now(),
      name: newExName || 'Exercise',
      type: newExType,
      sets: newExType !== 'cardio' ? newSets : undefined,
      reps: newExType !== 'cardio' ? newReps : undefined,
      weightKg: newExType === 'strength' ? newWeight : undefined,
      durationMins: newExType === 'cardio' ? newDuration : undefined,
      distanceKm: newExType === 'cardio' ? newDistance : undefined,
    };
    setExercisesList(prev => [...prev, item]);
  };

  const handleRemoveExercise = (id: string) => {
    playSound.tap();
    setExercisesList(prev => prev.filter(e => e.id !== id));
  };

  const handleLogWorkout = (e: React.MouseEvent) => {
    if (exercisesList.length === 0) return;
    logCustomWorkoutSession(sessionTitle, exercisesList, durationMins, sessionNotes, e);
    setActiveTab('history');
  };

  const personalRecords = workout.personalRecords || [
    { exerciseName: 'Bench Press', metricType: 'max_weight', value: 80, unit: 'kg', dateSet: '24 Sep 2025' },
    { exerciseName: 'Squat', metricType: 'max_weight', value: 110, unit: 'kg', dateSet: '22 Sep 2025' },
    { exerciseName: 'Deadlift', metricType: 'max_weight', value: 140, unit: 'kg', dateSet: '20 Sep 2025' },
    { exerciseName: 'Push-ups', metricType: 'max_reps', value: 50, unit: 'reps', dateSet: '25 Sep 2025' },
    { exerciseName: 'Running', metricType: 'max_distance', value: 5.0, unit: 'km', dateSet: '21 Sep 2025' },
  ];

  const historyEntries = workout.historyEntries || [];

  return (
    <div className="space-y-6 pb-28 px-4 pt-2 text-left animate-sys-fade">
      {/* Top Bar */}
      <div className="flex items-center justify-between animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('home');
          }}
          className="flex items-center gap-1.5 text-[#99907C] hover:text-cyan-300 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-display font-bold text-lg text-slate-100">Workout Engine</span>
        </button>

        <span className="text-xs font-technical font-bold text-teal-300 bg-teal-950/60 border border-teal-500/40 px-2.5 py-1 rounded-xl">
          Streak: {workout.streakDays}d
        </span>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl mat-surface border border-[#292A2F] font-technical text-xs">
        <button
          onClick={() => { playSound.tap(); setActiveTab('logger'); }}
          className={`py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeTab === 'logger'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-400/40 shadow-sm'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Log Session
        </button>

        <button
          onClick={() => { playSound.tap(); setActiveTab('history'); }}
          className={`py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeTab === 'history'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-400/40 shadow-sm'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          History ({historyEntries.length || workout.history.length})
        </button>

        <button
          onClick={() => { playSound.tap(); setActiveTab('prs'); }}
          className={`py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeTab === 'prs'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-400/40 shadow-sm'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Personal Records
        </button>
      </div>

      {/* ---------------- TAB 1: LOG WORKOUT SESSION ---------------- */}
      {activeTab === 'logger' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Live Stopwatch & Quick Summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl mat-surface p-4 border border-slate-800 space-y-2">
              <div className="text-[10px] text-[#99907C] font-technical uppercase">Live Stopwatch</div>
              <div className="text-xl font-technical font-bold text-cyan-300 text-glow-cyan">
                {formatTimer(stopwatchSeconds)}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <button
                  onClick={handleToggleTimer}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                    isTimerRunning
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 hover:bg-cyan-500/30'
                  }`}
                >
                  {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isTimerRunning ? 'Pause' : 'Start'}</span>
                </button>
                <button
                  onClick={handleResetTimer}
                  className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[#99907C] hover:text-slate-200 cursor-pointer"
                  title="Reset"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl mat-surface p-4 border border-slate-800 space-y-1 flex flex-col justify-between">
              <div className="text-[10px] text-[#99907C] font-technical uppercase">Session Summary</div>
              <div>
                <div className="text-lg font-technical font-bold text-teal-300">
                  {exercisesList.length} Exercises
                </div>
                <div className="text-[11px] text-[#99907C] font-body">
                  Validated XP & Strength gain on complete
                </div>
              </div>
              <div className="text-[10px] text-emerald-400 font-technical font-semibold">
                Anti-Exploit Limits Active
              </div>
            </div>
          </div>

          {/* Session Title & Duration */}
          <div className="rounded-2xl mat-surface p-4 border border-[#292A2F] space-y-3">
            <div>
              <label className="text-[11px] font-technical text-slate-300 block mb-1">Session Title</label>
              <input
                type="text"
                value={sessionTitle}
                onChange={e => setSessionTitle(e.target.value)}
                className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-xs text-[#E3E1E9] font-body focus:outline-none focus:border-teal-400"
                placeholder="e.g. Heavy Squats & Core Hypertrophy"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-technical text-slate-300 block mb-1">Duration (Mins)</label>
                <input
                  type="number"
                  min="5"
                  max="360"
                  value={durationMins}
                  onChange={e => setDurationMins(Number(e.target.value))}
                  className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-xs text-[#E3E1E9] font-technical focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-technical text-slate-300 block mb-1">Session Notes</label>
                <input
                  type="text"
                  value={sessionNotes}
                  onChange={e => setSessionNotes(e.target.value)}
                  className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-3 py-2 text-xs text-[#E3E1E9] font-body focus:outline-none focus:border-teal-400"
                  placeholder="Optional notes..."
                />
              </div>
            </div>
          </div>

          {/* Exercises Included in Session */}
          <div className="rounded-2xl mat-surface p-4 border border-[#292A2F] space-y-3">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
              <span className="font-display font-bold text-xs text-[#E3E1E9] flex items-center gap-1.5">
                <Dumbbell className="w-4 h-4 text-teal-400" />
                <span>Exercises ({exercisesList.length})</span>
              </span>
              <span className="text-[10px] text-[#99907C] font-technical">Supports Strength, Bodyweight & Cardio</span>
            </div>

            <div className="space-y-2">
              {exercisesList.map(ex => (
                <div key={ex.id} className="p-3 rounded-xl bg-[#0D0E13] border border-[#292A2F] flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-xs text-[#E3E1E9]">{ex.name}</span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-technical font-semibold bg-[#1E1F25] text-teal-300 uppercase">
                        {ex.type}
                      </span>
                    </div>

                    <div className="text-[11px] font-technical text-[#99907C] mt-1 flex items-center gap-3">
                      {ex.type === 'strength' && (
                        <>
                          <span>{ex.sets} sets</span>
                          <span>·</span>
                          <span>{ex.reps} reps</span>
                          <span>·</span>
                          <span className="text-[#E3E1E9] font-bold">{ex.weightKg} kg</span>
                        </>
                      )}
                      {ex.type === 'bodyweight' && (
                        <>
                          <span>{ex.sets} sets</span>
                          <span>·</span>
                          <span className="text-[#E3E1E9] font-bold">{ex.reps} reps (Bodyweight)</span>
                        </>
                      )}
                      {ex.type === 'cardio' && (
                        <>
                          <span>{ex.durationMins} mins</span>
                          {ex.distanceKm && ex.distanceKm > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-[#E3E1E9] font-bold">{ex.distanceKm} km</span>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleRemoveExercise(ex.id)}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer"
                    title="Remove Exercise"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add Exercise Builder Form */}
            <div className="pt-3 border-t border-[#292A2F] space-y-3">
              <span className="text-[11px] font-technical text-teal-300 font-bold block">Add Exercise to Session</span>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-[#99907C] block mb-0.5">Exercise Name</label>
                  <input
                    type="text"
                    value={newExName}
                    onChange={e => setNewExName(e.target.value)}
                    className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-2.5 py-1.5 text-xs text-[#E3E1E9] font-body focus:outline-none focus:border-teal-400"
                    placeholder="e.g. Bench Press, Squat, Running"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-[#99907C] block mb-0.5">Category Type</label>
                  <select
                    value={newExType}
                    onChange={e => setNewExType(e.target.value as any)}
                    className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-2.5 py-1.5 text-xs text-[#E3E1E9] font-body focus:outline-none focus:border-teal-400"
                  >
                    <option value="strength">Strength (Weight + Reps)</option>
                    <option value="bodyweight">Bodyweight (Reps)</option>
                    <option value="cardio">Cardio / Distance</option>
                  </select>
                </div>
              </div>

              {newExType !== 'cardio' ? (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-[#99907C] block mb-0.5">Sets</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={newSets}
                      onChange={e => setNewSets(Number(e.target.value))}
                      className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-2.5 py-1.5 text-xs text-[#E3E1E9] font-technical"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-[#99907C] block mb-0.5">Reps</label>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={newReps}
                      onChange={e => setNewReps(Number(e.target.value))}
                      className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-2.5 py-1.5 text-xs text-[#E3E1E9] font-technical"
                    />
                  </div>

                  {newExType === 'strength' && (
                    <div>
                      <label className="text-[10px] text-[#99907C] block mb-0.5">Weight (kg)</label>
                      <input
                        type="number"
                        min="0"
                        max="600"
                        value={newWeight}
                        onChange={e => setNewWeight(Number(e.target.value))}
                        className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-2.5 py-1.5 text-xs text-[#E3E1E9] font-technical"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-[#99907C] block mb-0.5">Duration (mins)</label>
                    <input
                      type="number"
                      min="1"
                      max="300"
                      value={newDuration}
                      onChange={e => setNewDuration(Number(e.target.value))}
                      className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-2.5 py-1.5 text-xs text-[#E3E1E9] font-technical"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-[#99907C] block mb-0.5">Distance (km)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={newDistance}
                      onChange={e => setNewDistance(Number(e.target.value))}
                      className="w-full bg-[#0D0E13] border border-[#292A2F] rounded-xl px-2.5 py-1.5 text-xs text-[#E3E1E9] font-technical"
                    />
                  </div>
                </div>
              )}

              <button
                onClick={handleAddExerciseToSession}
                className="w-full py-2 rounded-xl bg-[#1E1F25] hover:bg-white/10 border border-[#292A2F] text-teal-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Exercise</span>
              </button>
            </div>

            {/* Complete Workout Button */}
            <div className="pt-2">
              <button
                onClick={handleLogWorkout}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-[#E3E1E9] font-display font-bold text-sm shadow-[0_0_20px_rgba(45,212,191,0.3)] transition-all cursor-pointer"
              >
                [ FINISH & LOG WORKOUT SESSION ]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB 2: WORKOUT HISTORY ---------------- */}
      {activeTab === 'history' && (
        <div className="space-y-3 animate-in fade-in duration-200">
          <div className="p-3 rounded-2xl mat-surface border border-[#292A2F] flex items-center justify-between text-xs font-technical">
            <span className="text-[#E3E1E9] font-bold flex items-center gap-1.5">
              <History className="w-4 h-4 text-teal-400" />
              <span>Workout History Log</span>
            </span>
            <span className="text-[#99907C]">{historyEntries.length || workout.history.length} Sessions Recorded</span>
          </div>

          <div className="space-y-3">
            {historyEntries.length === 0 && workout.history.length === 0 ? (
              <div className="py-12 text-center text-[#6B6A72] text-xs font-technical mat-surface rounded-2xl border border-[#292A2F]">
                No previous workout sessions recorded yet. Log your first training session!
              </div>
            ) : (
              (historyEntries.length > 0 ? historyEntries : workout.history).map((entry: any, idx: number) => (
                <div key={entry.id || idx} className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-2 text-left">
                  <div className="flex items-center justify-between border-b border-[#292A2F] pb-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#E3E1E9]">{entry.title}</h3>
                      <span className="text-[10px] font-technical text-[#99907C]">{entry.dateStr || entry.date}</span>
                    </div>

                    <div className="text-right font-technical">
                      <span className="text-xs font-bold text-teal-300 block">+{entry.expGained || 50} EXP</span>
                      <span className="text-[10px] text-orange-400">{entry.caloriesBurned || entry.calories || 180} kcal</span>
                    </div>
                  </div>

                  <div className="text-xs font-technical text-slate-300">
                    Duration: <strong className="text-[#E3E1E9]">{entry.totalDurationMins || entry.duration} mins</strong>
                  </div>

                  {entry.exercises && entry.exercises.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] font-technical text-[#99907C] uppercase tracking-wider block">Exercises Logged:</span>
                      <div className="space-y-1">
                        {entry.exercises.map((ex: any, i: number) => (
                          <div key={i} className="text-xs font-body text-[#CBD5E1] flex items-center justify-between bg-[#0D0E13] px-2.5 py-1.5 rounded-lg border border-[#292A2F]">
                            <span className="font-semibold text-[#E3E1E9]">{ex.name}</span>
                            <span className="text-[11px] font-technical text-teal-300">
                              {ex.type === 'strength' && `${ex.sets}x${ex.reps} @ ${ex.weightKg}kg`}
                              {ex.type === 'bodyweight' && `${ex.sets}x${ex.reps} reps`}
                              {ex.type === 'cardio' && `${ex.durationMins}m ${ex.distanceKm ? `· ${ex.distanceKm}km` : ''}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {entry.notes && (
                    <div className="text-[11px] text-[#99907C] font-body pt-1 italic">
                      Notes: "{entry.notes}"
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ---------------- TAB 3: PERSONAL RECORDS (PRs) ---------------- */}
      {activeTab === 'prs' && (
        <div className="space-y-3 animate-in fade-in duration-200">
          <div className="p-3 rounded-2xl mat-surface border border-[#292A2F] flex items-center justify-between text-xs font-technical">
            <span className="text-[#E3E1E9] font-bold flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Personal Records (PRs) Tracker</span>
            </span>
            <span className="text-[#99907C]">{personalRecords.length} Records Maintained</span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {personalRecords.map((pr, idx) => (
              <div key={idx} className="p-3.5 rounded-xl mat-surface border border-[#292A2F] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-xs text-[#E3E1E9]">{pr.exerciseName}</h3>
                    <span className="text-[10px] font-technical text-[#99907C] uppercase tracking-wider">
                      {pr.metricType.replace('_', ' ')} · Set on {pr.dateSet}
                    </span>
                  </div>
                </div>

                <div className="text-right font-technical">
                  <div className="text-sm font-bold text-amber-300">
                    {pr.value} <span className="text-xs text-[#99907C] font-normal">{pr.unit}</span>
                  </div>
                  <span className="text-[9px] text-emerald-400 font-bold uppercase">PR Verified</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

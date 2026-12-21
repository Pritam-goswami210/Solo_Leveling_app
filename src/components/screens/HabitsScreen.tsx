import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  ArrowLeft,
  Flame,
  Plus,
  CheckCircle2,
  Sparkles,
  Sun,
  Dumbbell,
  Apple,
  ShieldAlert,
  Moon,
  BookOpen,
  X,
} from 'lucide-react';
import { StatType } from '../../types/system';

export const HabitsScreen: React.FC = () => {
  const { habits, toggleHabit, addHabit, setActiveScreen } = useSystem();
  const [frequencyTab, setFrequencyTab] = useState<'Daily' | 'Weekly' | 'Monthly'>('Daily');
  const [showAddModal, setShowAddModal] = useState(false);

  // New habit state
  const [title, setTitle] = useState('');
  const [stat, setStat] = useState<StatType>('discipline');
  const [exp, setExp] = useState(15);

  const filteredHabits = habits.filter(h => h.frequency === frequencyTab);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addHabit({
      title: title.trim(),
      frequency: frequencyTab,
      attribute: stat,
      expReward: exp,
    });

    setTitle('');
    setShowAddModal(false);
  };

  const getHabitIcon = (title: string) => {
    const lower = title.toLowerCase();
    if (lower.includes('wake') || lower.includes('morning')) {
      return <Sun className="w-5 h-5 text-amber-400" />;
    }
    if (lower.includes('exercise') || lower.includes('workout')) {
      return <Dumbbell className="w-5 h-5 text-teal-400" />;
    }
    if (lower.includes('eat') || lower.includes('food')) {
      return <Apple className="w-5 h-5 text-emerald-400" />;
    }
    if (lower.includes('social') || lower.includes('phone')) {
      return <ShieldAlert className="w-5 h-5 text-red-400" />;
    }
    if (lower.includes('read') || lower.includes('study')) {
      return <BookOpen className="w-5 h-5 text-cyan-400" />;
    }
    return <Flame className="w-5 h-5 text-orange-400" />;
  };

  return (
    <div className="space-y-6 pb-24 px-4 pt-2 animate-sys-fade">
      {/* Header */}
      <div className="flex items-center justify-between animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('home');
          }}
          className="flex items-center gap-1.5 text-[#99907C] hover:text-cyan-300 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-cinzel font-bold text-lg text-slate-100">Habits</span>
        </button>

        <button
          onClick={() => {
            playSound.tap();
            setShowAddModal(true);
          }}
          className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center hover:bg-cyan-500/30 transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Frequency Segmented Control (Daily, Weekly, Monthly) */}
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-slate-800">
        {(['Daily', 'Weekly', 'Monthly'] as const).map(freq => (
          <button
            key={freq}
            onClick={() => {
              playSound.tap();
              setFrequencyTab(freq);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
              frequencyTab === freq
                ? 'bg-gradient-to-r from-cyan-600/80 to-blue-600/80 text-[#E3E1E9] shadow-[0_0_12px_rgba(6,182,212,0.4)]'
                : 'text-[#99907C] hover:text-slate-200'
            }`}
          >
            {freq}
          </button>
        ))}
      </div>

      {/* Habit List (matching screenshot) */}
      <div className="space-y-3">
        {filteredHabits.map(habit => (
          <div
            key={habit.id}
            onClick={e => toggleHabit(habit.id, e)}
            className={`rounded-2xl holo-card p-4 border flex items-center justify-between cursor-pointer transition-all ${
              habit.completedToday
                ? 'bg-slate-900/40 border-slate-800'
                : 'bg-slate-900/80 border-cyan-500/25 hover:border-cyan-500/50 shadow-[0_4px_16px_rgba(0,0,0,0.4)]'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shadow-inner">
                {getHabitIcon(habit.title)}
              </div>
              <div>
                <div
                  className={`text-sm font-semibold ${
                    habit.completedToday ? 'line-through text-[#99907C]' : 'text-slate-100'
                  }`}
                >
                  {habit.title}
                </div>
                <div className="text-xs text-[#99907C] flex items-center gap-1 mt-0.5 font-mono-numbers">
                  <span>{habit.streak} day streak</span>
                  <span>·</span>
                  <span className="text-cyan-400 font-medium">+{habit.expReward} EXP</span>
                </div>
              </div>
            </div>

            {/* Checkmark circle */}
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                habit.completedToday
                  ? 'bg-teal-500/20 text-teal-400 border border-teal-400'
                  : 'border border-slate-600 hover:border-teal-400'
              }`}
            >
              {habit.completedToday && <CheckCircle2 className="w-5 h-5 fill-teal-400 text-[#3C2F00]" />}
            </div>
          </div>
        ))}
      </div>

      {/* Add Habit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-sm rounded-3xl holo-card p-6 border border-cyan-500/30 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-400" />
                <h3 className="font-cinzel font-bold text-lg text-slate-100">
                  New System Habit
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-[#99907C] hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Habit Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Meditate for 10 minutes"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Attribute Boost
                  </label>
                  <select
                    value={stat}
                    onChange={e => setStat(e.target.value as StatType)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="discipline">Discipline</option>
                    <option value="focus">Focus</option>
                    <option value="strength">Strength</option>
                    <option value="stamina">Stamina</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    EXP Reward
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="50"
                    value={exp}
                    onChange={e => setExp(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono-numbers text-slate-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-[#E3E1E9] font-cinzel font-bold text-xs tracking-wider shadow-[0_0_15px_rgba(6,182,212,0.4)] active:scale-98 transition-all cursor-pointer"
                >
                  Create Habit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

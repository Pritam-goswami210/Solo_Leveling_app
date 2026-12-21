import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { Plus, BookMarked, Sparkles, X, Heart, Smile, Award } from 'lucide-react';

export const JournalScreen: React.FC = () => {
  const { journal, addJournalEntry } = useSystem();
  const [showAddModal, setShowAddModal] = useState(false);
  const [content, setContent] = useState('');
  const [selectedTag, setSelectedTag] = useState('Productive');
  const [mood, setMood] = useState<'Triumphant' | 'Focused' | 'Exhausted' | 'Determined' | 'Reflective'>('Focused');

  const availableTags = ['Productive', 'Grateful', 'Study', 'Progress', 'Reflection', 'Mindset'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    addJournalEntry(content.trim(), [selectedTag], mood);
    setContent('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-6 pb-24 px-4 pt-2 animate-sys-fade">
      {/* Header */}
      <div className="flex items-start justify-between animate-sys-cascade-1">
        <div>
          <h1 className="text-2xl font-cinzel font-bold text-slate-100 tracking-wide">
            Journal
          </h1>
          <p className="text-xs text-[#99907C] font-medium">
            Hunter's daily logs & reflections.
          </p>
        </div>

        <button
          onClick={() => {
            playSound.tap();
            setShowAddModal(true);
          }}
          className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 hover:bg-cyan-500/30 text-cyan-300 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.25)] active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Entries List (matching screenshot) */}
      <div className="space-y-4">
        {journal.map(entry => (
          <div
            key={entry.id}
            className="rounded-3xl holo-card p-5 border border-slate-800 space-y-3 hover:border-cyan-500/30 transition-all shadow-[0_4px_16px_rgba(0,0,0,0.4)]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 font-mono-numbers">
                {entry.dateStr}
              </span>
              <span className="text-[10px] font-mono-numbers text-cyan-400">
                +{entry.expGained} EXP
              </span>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed font-normal">
              {entry.content}
            </p>

            {/* Tags (Zero-Pill: Clean unboxed metadata with subtle contrast) */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {entry.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-xs font-medium text-cyan-400 bg-cyan-950/40 border border-cyan-500/30 px-2.5 py-0.5 rounded-lg"
                >
                  {tag}
                </span>
              ))}
              {entry.mood && (
                <span className="text-xs font-medium text-purple-300 bg-purple-950/40 border border-purple-500/30 px-2.5 py-0.5 rounded-lg">
                  Mood: {entry.mood}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Entry Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
          <div className="relative w-full max-w-sm rounded-3xl holo-card p-6 border border-cyan-500/30 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <BookMarked className="w-5 h-5 text-cyan-400" />
                <h3 className="font-cinzel font-bold text-lg text-slate-100">
                  New Journal Entry
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-[#99907C] hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Hunter's Reflection
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="What monster did you conquer today? What insights leveled up your mind?"
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Primary Tag
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {availableTags.map(tag => (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => setSelectedTag(tag)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                        selectedTag === tag
                          ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-400'
                          : 'bg-slate-900 text-[#99907C] border border-slate-800'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Mindset & Mood
                </label>
                <select
                  value={mood}
                  onChange={e => setMood(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                >
                  <option value="Focused">Focused & Disciplined</option>
                  <option value="Triumphant">Triumphant / Major Breakthrough</option>
                  <option value="Determined">Determined to Overcome</option>
                  <option value="Reflective">Reflective & Calm</option>
                  <option value="Exhausted">Battle-Worn & Recovering</option>
                </select>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-[#E3E1E9] font-cinzel font-bold text-xs tracking-wider shadow-[0_0_15px_rgba(6,182,212,0.4)] active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Log Entry (+25 EXP)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

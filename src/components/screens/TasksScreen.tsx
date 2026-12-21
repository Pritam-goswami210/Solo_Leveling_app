import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { Plus, CheckCircle2, Trash2, Swords, Zap, Check, Calendar, Repeat, Award } from 'lucide-react';
import { TaskCategory, PriorityLevel, StatType } from '../../types/system';

export const TasksScreen: React.FC = () => {
  const { tasks, toggleTask, addTask, deleteTask, tierInfo, setActiveScreen, selectedItem, setSelectedItem } = useSystem();
  const [filter, setFilter] = useState<'today' | 'completed'>('today');
  const [showAddModal, setShowAddModal] = useState(false);

  // Detailed Custom Task Configuration Form State
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState<TaskCategory>('Work');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('High');
  const [newDifficulty, setNewDifficulty] = useState<'E' | 'D' | 'C' | 'B' | 'A' | 'S'>('C');
  const [newDeadline, setNewDeadline] = useState('Today');
  const [newRepeat, setNewRepeat] = useState<'none' | 'daily' | 'weekly'>('none');
  const [newExp, setNewExp] = useState(50);
  const [newStatReward, setNewStatReward] = useState<StatType>('discipline');

  const filteredTasks = tasks.filter(task => {
    if (filter === 'completed') return task.completed;
    return !task.completed;
  });

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    addTask({
      title: newTitle.trim(),
      description: newDescription.trim() || undefined,
      category: newCategory,
      priority: newPriority,
      difficulty: newDifficulty,
      deadline: newDeadline,
      repeatSchedule: newRepeat,
      exp: Math.min(250, Math.max(20, Number(newExp) || 50)), // Meaningful rewards validation
      attribute: newStatReward,
      statReward: newStatReward,
    });

    setNewTitle('');
    setNewDescription('');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-4 pb-28 px-4 pt-2 text-left animate-sys-fade">
      {/* Screen Header */}
      <div className="flex items-center justify-between border-b border-[#292A2F] pb-3 animate-sys-cascade-1">
        <div>
          <h1 className="text-2xl font-display font-bold text-[#E3E1E9]">
            Task Engine & Quests
          </h1>
          <p className="text-xs text-[#99907C]">Configure meaningful personal tasks with custom XP & stat rewards.</p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              playSound.tap();
              setActiveScreen('routine_generator');
            }}
            className="px-3 py-2 rounded-xl bg-purple-950/60 hover:bg-purple-900 border border-purple-500/40 text-purple-200 font-display font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
            title="Generate AI Routine"
          >
            <Zap className="w-3.5 h-3.5 text-purple-300" />
            <span>AI Routine</span>
          </button>
          <button
            onClick={() => {
              playSound.tap();
              setShowAddModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-[#E3E1E9] font-display font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl mat-surface border border-[#292A2F] font-technical text-xs">
        <button
          onClick={() => {
            playSound.tap();
            setFilter('today');
          }}
          className={`py-2 rounded-lg font-bold transition-all cursor-pointer ${
            filter === 'today'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-sm'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Active ({tasks.filter(t => !t.completed).length})
        </button>

        <button
          onClick={() => {
            playSound.tap();
            setFilter('completed');
          }}
          className={`py-2 rounded-lg font-bold transition-all cursor-pointer ${
            filter === 'completed'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shadow-sm'
              : 'text-[#99907C] hover:text-[#E3E1E9]'
          }`}
        >
          Completed ({tasks.filter(t => t.completed).length})
        </button>
      </div>

      {/* Task Cards List */}
      <div className="space-y-2.5">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-12 mat-surface rounded-2xl border border-[#292A2F] p-6 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto opacity-70" />
            <h3 className="font-display font-bold text-sm text-[#E3E1E9]">
              {filter === 'completed' ? 'No completed tasks yet!' : 'All clear! Outstanding execution!'}
            </h3>
            <p className="text-xs text-[#99907C] font-body">
              {filter === 'completed' ? 'Finish an active task to see it here.' : 'Tap "Configure Task" above to add your own custom task.'}
            </p>
          </div>
        ) : (
          filteredTasks.map(task => {
            const isSelected = selectedItem?.id === task.id;
            return (
              <div
                key={task.id}
                onClick={() => setSelectedItem?.({ type: 'task', id: task.id, title: task.title, data: task })}
                className={`p-4 rounded-2xl mat-surface border transition-all flex items-start justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-950/40 shadow-[0_0_15px_rgba(6,182,212,0.25)] ring-1 ring-cyan-400'
                    : task.completed
                    ? 'border-emerald-500/40 bg-emerald-950/20 opacity-70'
                    : 'border-[#292A2F] hover:border-cyan-400/50 shadow-sm'
                }`}
              >
                <div
                  onClick={e => {
                    e.stopPropagation();
                    toggleTask(task.id, e);
                  }}
                  className="flex items-start gap-3 flex-1 min-w-0"
                >
                  {/* Big Tap Checkbox */}
                  <div
                    className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 transition-all mt-0.5 ${
                      task.completed
                        ? 'border-emerald-400 bg-emerald-500 text-[#3C2F00]'
                        : 'border-white/30 bg-[#1E1F25] hover:border-cyan-400'
                    }`}
                  >
                    {task.completed && <Check className="w-4 h-4 stroke-[3]" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-technical text-cyan-400">
                      <span className="uppercase font-bold">{task.category}</span>
                      {task.difficulty && (
                        <>
                          <span className="text-[#6B6A72]" aria-hidden="true">·</span>
                          <span className="uppercase font-semibold text-purple-300">Rank {task.difficulty}</span>
                        </>
                      )}
                      {isSelected && (
                        <span className="ml-auto px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-bold">
                          SELECTED
                        </span>
                      )}
                    </div>

                  <div
                    className={`text-sm font-body font-semibold mt-1 ${
                      task.completed ? 'line-through text-[#99907C]' : 'text-[#E3E1E9]'
                    }`}
                  >
                    {task.title}
                  </div>

                  {task.description && (
                    <p className="text-xs text-[#99907C] font-body mt-0.5">
                      {task.description}
                    </p>
                  )}

                  <div className="flex items-center gap-3 mt-2 text-[10px] font-technical text-[#99907C]">
                    <span>Priority: <strong className="text-[#E3E1E9]">{task.priority}</strong></span>
                    {task.deadline && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-cyan-400" />
                          <span>{task.deadline}</span>
                        </span>
                      </>
                    )}
                    {task.repeatSchedule && task.repeatSchedule !== 'none' && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-1 capitalize">
                          <Repeat className="w-3 h-3 text-amber-400" />
                          <span>{task.repeatSchedule}</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-400/30 font-technical text-xs font-bold text-cyan-300 text-glow-cyan">
                  +{task.exp} XP
                </span>

                <button
                  onClick={() => deleteTask(task.id)}
                  className="text-[#6B6A72] hover:text-rose-400 p-1.5 transition-colors cursor-pointer"
                  title="Delete Task"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            );
          })
        )}
      </div>

      {/* Custom Task Configuration Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-md rounded-3xl mat-overlay p-5 border border-cyan-500/30 text-left space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-[#292A2F] pb-3">
              <div>
                <h3 className="font-display font-bold text-base text-[#E3E1E9]">
                  Configure Custom Task
                </h3>
                <p className="text-[11px] text-[#99907C]">Meaningful actions generate meaningful rewards.</p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-[#99907C] hover:text-[#E3E1E9] text-xs cursor-pointer font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3.5 text-xs">
              <div>
                <label className="font-technical text-[#E3E1E9] font-bold block mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  placeholder="e.g. Finish assignment / Read 20 pages / Clean desk"
                  autoFocus
                  className="w-full px-3 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] placeholder-[#6B6A72] focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="font-technical text-[#E3E1E9] font-bold block mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  value={newDescription}
                  onChange={e => setNewDescription(e.target.value)}
                  placeholder="e.g. Chapters 4 and 5 with detailed summary"
                  className="w-full px-3 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] placeholder-[#6B6A72] focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-technical text-[#E3E1E9] font-bold block mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] focus:outline-none focus:border-cyan-400 font-body"
                  >
                    <option value="Work">Work / Professional</option>
                    <option value="Health">Health / Fitness</option>
                    <option value="Personal">Personal</option>
                    <option value="Learning">Learning / Study</option>
                    <option value="Fitness">Fitness</option>
                  </select>
                </div>

                <div>
                  <label className="font-technical text-[#E3E1E9] font-bold block mb-1">
                    Priority
                  </label>
                  <select
                    value={newPriority}
                    onChange={e => setNewPriority(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] focus:outline-none focus:border-cyan-400 font-body"
                  >
                    <option value="High">High Priority</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="Low">Low Priority</option>
                    <option value="Elite">Elite Priority</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-technical text-[#E3E1E9] font-bold block mb-1">
                    Difficulty
                  </label>
                  <select
                    value={newDifficulty}
                    onChange={e => setNewDifficulty(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] focus:outline-none focus:border-cyan-400 font-technical"
                  >
                    <option value="E">Rank E</option>
                    <option value="D">Rank D</option>
                    <option value="C">Rank C</option>
                    <option value="B">Rank B</option>
                    <option value="A">Rank A</option>
                    <option value="S">Rank S</option>
                  </select>
                </div>

                <div>
                  <label className="font-technical text-[#E3E1E9] font-bold block mb-1">
                    Deadline
                  </label>
                  <input
                    type="text"
                    value={newDeadline}
                    onChange={e => setNewDeadline(e.target.value)}
                    placeholder="e.g. Today, Tomorrow"
                    className="w-full px-2.5 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="font-technical text-[#E3E1E9] font-bold block mb-1">
                    Repeat
                  </label>
                  <select
                    value={newRepeat}
                    onChange={e => setNewRepeat(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] focus:outline-none focus:border-cyan-400 font-body"
                  >
                    <option value="none">None</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#292A2F]">
                <div>
                  <label className="font-technical text-cyan-300 font-bold block mb-1">
                    XP Reward (20–250)
                  </label>
                  <input
                    type="number"
                    min="20"
                    max="250"
                    value={newExp}
                    onChange={e => setNewExp(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] font-technical focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="font-technical text-cyan-300 font-bold block mb-1">
                    Stat Reward
                  </label>
                  <select
                    value={newStatReward}
                    onChange={e => setNewStatReward(e.target.value as StatType)}
                    className="w-full px-3 py-2 rounded-xl mat-surface border border-[#292A2F] text-xs text-[#E3E1E9] focus:outline-none focus:border-cyan-400 font-body uppercase"
                  >
                    <option value="strength">Strength</option>
                    <option value="agility">Agility</option>
                    <option value="vitality">Vitality</option>
                    <option value="discipline">Discipline</option>
                    <option value="intelligence">Intelligence</option>
                    <option value="focus">Focus</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-[#E3E1E9] font-display font-bold text-xs shadow-[0_0_16px_rgba(6,182,212,0.4)] transition-all cursor-pointer"
                >
                  [ CREATE CUSTOM TASK ]
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

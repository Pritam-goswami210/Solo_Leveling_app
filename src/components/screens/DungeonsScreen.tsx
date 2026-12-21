import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import {
  ArrowLeft,
  Skull,
  Lock,
  Swords,
  CheckCircle2,
  Trophy,
} from 'lucide-react';

export const DungeonsScreen: React.FC = () => {
  const { user, dungeonGates, completeDungeonTrial, setActiveScreen } = useSystem();
  const [selectedGateId, setSelectedGateId] = useState<string>('gate-e1');

  const selectedGate = dungeonGates.find(g => g.id === selectedGateId) || dungeonGates[0];
  const isLocked = user.level < selectedGate.minLevelRequired;
  const hpPercentage = Math.round((selectedGate.bossCurrentHp / selectedGate.bossMaxHp) * 100);

  return (
    <div className="space-y-5 pb-28 px-4 pt-2 animate-sys-fade">
      {/* Top Header */}
      <div className="flex items-center justify-between border-b border-[#292A2F] pb-3 text-left animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('home');
          }}
          className="flex items-center gap-2 text-[#99907C] hover:text-[#E3E1E9] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="font-display font-bold text-xl text-[#E3E1E9]">Boss Gates</span>
        </button>

        <span className="text-xs font-technical text-rose-400 font-bold uppercase tracking-wider">
          ⚔️ Boss Battles
        </span>
      </div>

      {/* Gate Selector Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {dungeonGates.map(gate => {
          const locked = user.level < gate.minLevelRequired;
          const isSelected = gate.id === selectedGate.id;

          return (
            <button
              key={gate.id}
              onClick={() => {
                playSound.tap();
                setSelectedGateId(gate.id);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-technical font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 border flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-rose-500/20 text-rose-300 border-rose-400 shadow-sm'
                  : 'mat-surface text-[#99907C] border-[#292A2F] hover:border-[#34343A]'
              }`}
            >
              {locked ? (
                <Lock className="w-3.5 h-3.5 text-[#6B6A72]" />
              ) : gate.cleared ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Swords className="w-3.5 h-3.5 text-rose-400" />
              )}
              <span>{gate.rank}-Rank Boss</span>
            </button>
          );
        })}
      </div>

      {/* Boss Card */}
      <div className="p-4 rounded-2xl mat-surface border border-rose-500/30 space-y-3 text-left shadow-lg">
        <div className="flex items-start justify-between">
          <div className="space-y-0.5">
            <span className="inline-flex items-center px-2 py-1 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[10px] font-technical font-bold uppercase leading-none">
              {selectedGate.rank}-Rank · Level {selectedGate.minLevelRequired}+ Req
            </span>

            <h2 className="text-xl font-display font-bold text-[#E3E1E9] pt-1">
              {selectedGate.bossName}
            </h2>
            <p className="text-xs text-[#99907C] font-body italic">
              "{selectedGate.bossTitle}"
            </p>
          </div>

          <div className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-right">
            <span className="text-[10px] text-amber-300 uppercase block font-technical">Reward</span>
            <span className="text-xs font-technical font-bold text-[#E3E1E9]">+{selectedGate.rewardExp} XP</span>
          </div>
        </div>

        {/* Boss Health Bar */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs font-technical">
            <span className="text-[#99907C] flex items-center gap-1.5 font-bold">
              <Skull className="w-3.5 h-3.5 text-rose-400" />
              <span>Boss Health</span>
            </span>
            <span className={`font-bold tabular-nums ${hpPercentage > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
              {selectedGate.bossCurrentHp} / {selectedGate.bossMaxHp} HP ({hpPercentage}%)
            </span>
          </div>

          <div className="w-full h-3 bg-[#0D0E13] rounded-full overflow-hidden border border-[#292A2F]">
            <div
              className={`h-full transition-all duration-500 ${
                hpPercentage === 0
                  ? 'bg-emerald-400'
                  : 'bg-gradient-to-r from-rose-600 to-rose-400'
              }`}
              style={{ width: `${hpPercentage}%` }}
            />
          </div>
        </div>

        {selectedGate.cleared && (
          <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-display font-bold flex items-center justify-center gap-2">
            <Trophy className="w-4 h-4" />
            <span>Boss Defeated! Gate Conquered!</span>
          </div>
        )}
      </div>

      {/* Real-Life Attack Directives */}
      <div className="space-y-2.5 text-left">
        <div className="border-b border-[#292A2F] pb-1.5">
          <h3 className="text-sm font-display font-bold text-[#E3E1E9]">
            How to Attack the Boss
          </h3>
          <p className="text-xs text-[#99907C]">Do these real-world actions to deal damage!</p>
        </div>

        {isLocked ? (
          <div className="py-10 text-center space-y-2 mat-surface rounded-2xl border border-[#292A2F] p-6">
            <Lock className="w-8 h-8 mx-auto text-[#6B6A72]" />
            <div className="font-display text-base font-bold text-[#E3E1E9]">
              Gate is Locked
            </div>
            <p className="text-xs text-[#99907C] font-technical">
              Reach Level {selectedGate.minLevelRequired} to unlock this boss battle!
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {selectedGate.trials.map(trial => (
              <div
                key={trial.id}
                className={`p-3.5 rounded-2xl mat-surface border transition-all flex items-center justify-between gap-3 ${
                  trial.completed
                    ? 'border-emerald-500/40 bg-emerald-950/20 opacity-70'
                    : 'border-[#292A2F] hover:border-rose-400/40 shadow-sm'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-body font-bold text-[#E3E1E9]">
                    <span className={trial.completed ? 'line-through text-[#99907C]' : 'text-[#E3E1E9]'}>
                      {trial.title}
                    </span>
                  </div>

                  <p className="text-xs text-[#99907C] font-body mt-0.5">
                    {trial.description}
                  </p>

                  <div className="text-[11px] font-technical text-rose-300 mt-1 font-semibold">
                    💥 Deals {trial.damageToBoss}% Boss Damage
                  </div>
                </div>

                <button
                  onClick={e => completeDungeonTrial(selectedGate.id, trial.id, e)}
                  disabled={trial.completed || selectedGate.cleared}
                  className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold transition-all shrink-0 cursor-pointer shadow-md ${
                    trial.completed
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                      : 'bg-rose-600 hover:bg-rose-500 text-[#E3E1E9] active:scale-95'
                  }`}
                >
                  {trial.completed ? 'Done! ✓' : 'Attack! ⚔️'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

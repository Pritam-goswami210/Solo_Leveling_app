import React, { useState } from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { AlertTriangle, RotateCcw, Sparkles, Check, Trash2 } from 'lucide-react';

interface RestartSystemModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RestartSystemModal: React.FC<RestartSystemModalProps> = ({ isOpen, onClose }) => {
  const { restartSystemProgression, factoryResetSystem } = useSystem();
  const [phase, setPhase] = useState<'prompt' | 'factoryConfirm' | 'animating'>('prompt');

  if (!isOpen) return null;

  const handleRestartProgression = () => {
    playSound.levelUp();
    setPhase('animating');

    setTimeout(() => {
      restartSystemProgression();
      onClose();
    }, 2800);
  };

  const handleFactoryReset = () => {
    playSound.levelUp();
    setPhase('animating');

    setTimeout(() => {
      factoryResetSystem();
      onClose();
    }, 2800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in select-none">
      {/* PHASE 1: SYSTEM WARNING PROMPT */}
      {phase === 'prompt' && (
        <div className="relative w-full max-w-sm rounded-2xl mat-overlay p-6 text-left space-y-4 shadow-2xl border border-rose-500/30 animate-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="space-y-1 text-center pb-2 border-b border-[#292A2F]">
            <div className="w-10 h-10 mx-auto rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-2">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <span className="text-[10px] font-technical text-rose-400 uppercase tracking-widest block">
              SYSTEM WARNING
            </span>
            <h3 className="font-display font-bold text-lg text-[#E3E1E9]">
              RESTARTING THE SYSTEM WILL ERASE YOUR CURRENT PROGRESSION.
            </h3>
          </div>

          {/* Warning List */}
          <div className="space-y-2">
            <div className="text-[11px] font-technical text-[#99907C] uppercase tracking-wider">
              The following will be reset:
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-3 rounded-xl bg-[#0D0E13] border border-[#292A2F] font-technical text-xs text-rose-300/90">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>LEVEL</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>XP</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>STATS</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>QUEST HISTORY</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>ACHIEVEMENTS</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>INVENTORY</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>STREAKS</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>SIDE QUESTS</span>
              </div>
              <div className="flex items-center gap-1.5 col-span-2">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>REWARDS & DUNGEON PROGRESS</span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-500/20 text-center font-technical text-[11px] text-rose-300 font-bold uppercase tracking-wider">
              THIS ACTION CANNOT BE UNDONE.
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            <button
              onClick={handleRestartProgression}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-[#E3E1E9] font-display font-bold text-xs uppercase tracking-widest transition-all shadow-[0_4px_16px_rgba(244,63,94,0.3)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>[ RESTART SYSTEM ]</span>
            </button>

            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl border border-[#292A2F] mat-surface hover:bg-[#1E1F25] text-[#99907C] hover:text-[#E3E1E9] font-display font-bold text-xs uppercase tracking-widest transition-all cursor-pointer"
            >
              [ CANCEL ]
            </button>
          </div>

          {/* Factory Reset Optional Sub-Option */}
          <div className="pt-2 border-t border-[#292A2F] text-center">
            <button
              onClick={() => setPhase('factoryConfirm')}
              className="text-[10px] font-technical text-[#6B6A72] hover:text-rose-400 transition-colors cursor-pointer"
            >
              Advanced: Factory Reset (Includes Audio & Interface Settings) →
            </button>
          </div>
        </div>
      )}

      {/* PHASE 1B: FACTORY RESET SECOND CONFIRMATION */}
      {phase === 'factoryConfirm' && (
        <div className="relative w-full max-w-sm rounded-2xl mat-overlay p-6 text-left space-y-4 shadow-2xl border border-amber-500/30 animate-in zoom-in-95 duration-200">
          <div className="space-y-1 text-center pb-2 border-b border-[#292A2F]">
            <div className="w-10 h-10 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-2">
              <Trash2 className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-technical text-amber-400 uppercase tracking-widest block">
              FACTORY RESET CONFIRMATION
            </span>
            <h3 className="font-display font-bold text-base text-[#E3E1E9]">
              Wipe All Local Storage & Settings?
            </h3>
          </div>

          <p className="text-xs text-[#99907C] font-body leading-relaxed">
            This will wipe all application preferences (sound, themes, audio synthesizer, and cached profile archives).
          </p>

          <div className="space-y-2 pt-2">
            <button
              onClick={handleFactoryReset}
              className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-[#E3E1E9] font-display font-bold text-xs uppercase tracking-widest transition-all shadow-[0_4px_16px_rgba(245,158,11,0.3)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <Trash2 className="w-4 h-4" />
              <span>[ CONFIRM FACTORY WIPE ]</span>
            </button>

            <button
              onClick={() => setPhase('prompt')}
              className="w-full py-2.5 rounded-xl border border-[#292A2F] mat-surface hover:bg-[#1E1F25] text-[#99907C] hover:text-[#E3E1E9] font-display font-bold text-xs uppercase tracking-widest transition-all cursor-pointer"
            >
              [ BACK TO STANDARD RESTART ]
            </button>
          </div>
        </div>
      )}

      {/* PHASE 2: CINEMATIC RESET SEQUENCE BANNER */}
      {phase === 'animating' && (
        <div className="relative w-full max-w-sm rounded-2xl bg-[#0D0E13] p-8 text-center space-y-6 shadow-2xl border border-cyan-400/40 animate-in zoom-in-95 duration-300">
          <div className="w-14 h-14 mx-auto rounded-full border-2 border-cyan-400/40 flex items-center justify-center animate-spin">
            <div className="w-4 h-4 bg-cyan-400 rounded-full animate-ping" />
          </div>

          <div className="space-y-3 font-technical">
            <div className="text-xs text-rose-400 font-bold tracking-[0.3em] uppercase">
              SYSTEM RESET
            </div>
            <div className="text-sm text-cyan-300 tracking-widest uppercase animate-pulse">
              AWAKENING SEQUENCE INITIATED...
            </div>

            <div className="py-3 px-4 rounded-xl bg-[#07101D] border border-[#292A2F] space-y-1 text-center">
              <div className="text-2xl font-display font-bold text-[#E3E1E9] tracking-widest">
                LEVEL 1
              </div>
              <div className="text-xs text-cyan-400 font-bold tracking-wider">
                0 XP
              </div>
              <div className="text-xs text-[#99907C] font-semibold tracking-wider">
                RANK E
              </div>
            </div>

            <p className="text-xs text-[#E3E1E9] font-display font-bold tracking-widest uppercase pt-2">
              YOUR JOURNEY BEGINS AGAIN.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

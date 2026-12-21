import React from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { ArrowLeft, Shield, ShieldAlert, Clock, RotateCcw, Ban, Info } from 'lucide-react';

export const PenaltySettingsScreen: React.FC = () => {
  const { lifecycleRules, updateLifecycleRules, penalties, setActiveScreen } = useSystem();

  const toggle = (key: 'penaltiesEnabled' | 'hardcoreMode', value: boolean) =>
    updateLifecycleRules({ [key]: value });

  return (
    <div className="space-y-4 pb-28 px-4 pt-2 animate-sys-fade">
      <div className="flex items-center justify-between animate-sys-cascade-1">
        <button
          onClick={() => {
            playSound.tap();
            setActiveScreen('notification_settings');
          }}
          className="flex items-center gap-1.5 text-xs text-[#99907C] hover:text-[#E3E1E9] font-technical transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#6B6A72]" />
          <span>Notifications</span>
        </button>
        <span className="text-[10px] font-technical text-cyan-400 uppercase tracking-widest">
          Quest Rules
        </span>
      </div>

      <h1 className="text-2xl font-display font-bold text-[#E3E1E9] animate-sys-cascade-1">Quest Rules</h1>
      <p className="text-xs text-[#99907C] font-body -mt-2 leading-relaxed animate-sys-cascade-1">
        How the System treats missed objectives.
      </p>

      {/* Penalties master switch */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-3 animate-sys-cascade-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-display font-bold text-[#E3E1E9]">Penalties</p>
              <p className="text-[10px] font-technical text-[#6B6A72]">Off by default</p>
            </div>
          </div>
          <button
            onClick={() => toggle('penaltiesEnabled', !lifecycleRules.penaltiesEnabled)}
            className={`shrink-0 w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
              lifecycleRules.penaltiesEnabled ? 'bg-amber-500' : 'bg-white/10'
            }`}
            role="switch"
            aria-checked={lifecycleRules.penaltiesEnabled}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
                lifecycleRules.penaltiesEnabled ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
          <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-[10px] text-emerald-200/90 font-technical leading-relaxed">
            Penalties are fictional only. The System can never impose exercise, food, sleep,
            financial, or any other real-world consequence for missing a quest.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <Stepper
            label="Grace period"
            value={lifecycleRules.gracePeriodDays}
            unit="days"
            min={0}
            max={14}
            disabled={lifecycleRules.hardcoreMode}
            onChange={v => updateLifecycleRules({ gracePeriodDays: v })}
          />
          <Stepper
            label="Misses before penalty"
            value={lifecycleRules.missesBeforePenalty}
            unit="misses"
            min={1}
            max={14}
            disabled={!lifecycleRules.penaltiesEnabled}
            onChange={v => updateLifecycleRules({ missesBeforePenalty: v })}
          />
          <Stepper
            label="Max XP withheld"
            value={lifecycleRules.maxXpLossPercent}
            unit="%"
            min={0}
            max={lifecycleRules.xpFloorPercent ? 30 : 0}
            disabled={!lifecycleRules.penaltiesEnabled}
            onChange={v => updateLifecycleRules({ maxXpLossPercent: v })}
          />
        </div>

        {lifecycleRules.penaltiesEnabled && (
          <p className="text-[10px] text-amber-300/80 font-technical leading-relaxed pt-1">
            XP is clamped so it can never fall below{' '}
            {100 - lifecycleRules.maxXpLossPercent}% of the quest reward. This is the ceiling.
          </p>
        )}
      </div>

      {/* Hardcore */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] flex items-center justify-between gap-3 animate-sys-cascade-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Ban className="w-4 h-4 text-rose-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-display font-bold text-[#E3E1E9]">Hardcore Mode</p>
            <p className="text-[10px] font-technical text-[#6B6A72]">
              Removes the grace period entirely
            </p>
          </div>
        </div>
        <button
          onClick={() => toggle('hardcoreMode', !lifecycleRules.hardcoreMode)}
          className={`shrink-0 w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
            lifecycleRules.hardcoreMode ? 'bg-rose-500' : 'bg-white/10'
          }`}
          role="switch"
          aria-checked={lifecycleRules.hardcoreMode}
        >
          <span
            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${
              lifecycleRules.hardcoreMode ? 'left-[22px]' : 'left-0.5'
            }`}
          />
        </button>
      </div>

      {/* Penalty history */}
      <div className="p-4 rounded-2xl mat-surface border border-[#292A2F] space-y-2 animate-sys-cascade-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#99907C]" />
            <p className="text-xs font-display font-bold text-[#E3E1E9]">Penalty History</p>
          </div>
          <span className="text-[10px] font-technical text-[#6B6A72]">{penalties.length} applied</span>
        </div>

        {penalties.length === 0 ? (
          <p className="text-[11px] text-[#6B6A72] font-technical">
            No penalties have been applied. Nothing is listed here because nothing happened.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {penalties.map(p => (
              <div key={p.id} className="p-2 rounded-xl bg-black/20 border border-[#292A2F]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-amber-200 truncate">{p.questTitle}</span>
                  <span className="shrink-0 text-[10px] font-technical text-amber-400 font-bold">
                    -{p.amount} XP
                  </span>
                </div>
                <p className="text-[9px] text-[#6B6A72] font-technical mt-0.5">
                  {new Date(p.appliedAt).toLocaleDateString()} · fictional only
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/20">
        <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
        <p className="text-[10px] text-cyan-200/80 font-technical leading-relaxed">
          A missed quest is far more often a planning problem than a discipline problem. The default
          configuration assumes that, and only applies consequences if you explicitly ask for them.
        </p>
      </div>
    </div>
  );
};

const Stepper: React.FC<{
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}> = ({ label, value, unit, min, max, disabled, onChange }) => (
  <div className={`flex items-center justify-between ${disabled ? 'opacity-40' : ''}`}>
    <span className="text-[11px] font-technical text-[#99907C]">{label}</span>
    <div className="flex items-center gap-2">
      <button
        onClick={() => !disabled && onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        className="w-7 h-7 rounded-lg bg-[#1E1F25] border border-[#292A2F] text-[#E3E1E9] text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
      >
        −
      </button>
      <span className="text-[11px] font-technical text-[#E3E1E9] font-bold tabular-nums w-14 text-center">
        {value} {unit}
      </span>
      <button
        onClick={() => !disabled && onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        className="w-7 h-7 rounded-lg bg-[#1E1F25] border border-[#292A2F] text-[#E3E1E9] text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
      >
        +
      </button>
    </div>
  </div>
);
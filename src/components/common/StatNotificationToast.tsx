import React from 'react';
import { useSystem } from '../../context/SystemContext';
import { Dumbbell, Zap, Heart, Shield, BookOpen, Target, Sparkles } from 'lucide-react';
import { StatType } from '../../types/system';

const STAT_ICONS: Record<StatType, React.FC<{ className?: string }>> = {
  strength: Dumbbell,
  agility: Zap,
  vitality: Heart,
  discipline: Shield,
  intelligence: BookOpen,
  focus: Target,
};

export const StatNotificationToast: React.FC = () => {
  const { statNotifications } = useSystem();

  if (!statNotifications || statNotifications.length === 0) return null;

  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 pointer-events-none max-w-xs w-full px-4">
      {statNotifications.map(item => {
        const Icon = STAT_ICONS[item.stat] || Sparkles;

        return (
          <div
            key={item.id}
            className="w-full py-2 px-3.5 rounded-xl mat-overlay border border-cyan-400/40 shadow-[0_4px_20px_rgba(0,0,0,0.7)] flex items-center justify-between gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
                <Icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 text-left">
                <div className="text-xs font-display font-bold text-[#E3E1E9] tracking-wider flex items-center gap-1.5">
                  <span className="text-cyan-300">+{item.amount}</span>
                  <span className="uppercase">{item.statName}</span>
                </div>
                <div className="text-[10px] text-[#99907C] font-technical truncate">
                  {item.activityName}
                </div>
              </div>
            </div>

            <span className="text-[9px] font-technical px-1.5 py-0.5 rounded bg-[#1E1F25] border border-[#292A2F] text-cyan-300 uppercase shrink-0">
              Stat Gained
            </span>
          </div>
        );
      })}
    </div>
  );
};

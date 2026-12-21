import React from 'react';
import { useSystem } from '../../context/SystemContext';

export const FloatingExp: React.FC = () => {
  const { floatingExpList } = useSystem();

  if (floatingExpList.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {floatingExpList.map(item => (
        <div
          key={item.id}
          className="absolute transform -translate-x-1/2 -translate-y-1/2 font-technical font-bold text-xs text-cyan-300 bg-[#07101D]/90 backdrop-blur-sm border border-cyan-400/40 px-2 py-0.5 rounded shadow-[0_0_12px_rgba(41,217,255,0.35)] animate-float-exp flex items-center gap-1 whitespace-nowrap"
          style={{
            left: `${item.x}px`,
            top: `${item.y}px`,
          }}
        >
          <span className="text-amber-400 font-display text-[11px]">✦</span>
          <span>+{item.amount} EXP</span>
        </div>
      ))}
    </div>
  );
};

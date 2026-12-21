import React from 'react';
import { useSystem } from '../../context/SystemContext';
import { playSound } from '../../utils/sound';
import { Wifi, Battery, ArrowRight } from 'lucide-react';
import { SystemSigil } from '../common/SystemSigil';
import coverImg from '../../assets/images/system_hunter_cover_1790958473774.jpg';

export const CoverScreen: React.FC = () => {
  const { setActiveScreen } = useSystem();

  const handleEnterSystem = () => {
    playSound.questComplete();
    setActiveScreen('home');
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-slate-950 text-slate-100 select-none animate-sys-fade">
      {/* Background Cover Image with atmospheric lighting */}
      <div className="absolute inset-0 z-0">
        <img
          src={coverImg}
          alt="The System Awakening"
          className="w-full h-full object-cover object-top opacity-90 scale-105 transform hover:scale-100 transition-transform duration-1000"
          referrerPolicy="no-referrer"
        />
        {/* Gradients to blend smoothly with text and HUD */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-transparent to-slate-950/95" />
        <div className="absolute inset-0 bg-radial from-cyan-950/20 via-transparent to-black/70" />
      </div>

      {/* Android Top Status Bar */}
      <div className="relative z-10 flex items-center justify-between px-6 pt-3 pb-2 text-[11px] font-medium text-slate-300 font-mono-numbers">
        <span>9:41</span>
        <div className="flex items-center gap-2">
          <div className="flex items-end gap-0.5 h-2.5">
            <div className="w-0.5 h-1 bg-slate-300 rounded-xs" />
            <div className="w-0.5 h-1.5 bg-slate-300 rounded-xs" />
            <div className="w-0.5 h-2 bg-slate-300 rounded-xs" />
            <div className="w-0.5 h-2.5 bg-slate-300 rounded-xs" />
          </div>
          <Wifi className="w-3 h-3 text-slate-300" />
          <Battery className="w-3.5 h-3.5 text-slate-300" />
        </div>
      </div>

      {/* Middle Spacer */}
      <div className="flex-1" />

      {/* Hero Content Area */}
      <div className="relative z-10 px-6 pb-12 text-center space-y-6 max-w-sm mx-auto w-full">
        {/* Sacred System Sigil — official app logo */}
        <div className="mx-auto w-28 h-28 flex items-center justify-center text-[#D4AF37] drop-shadow-[0_0_18px_rgba(212,175,55,0.8)] animate-pulse">
          <SystemSigil className="w-full h-full" />
        </div>

        {/* Title */}
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-cinzel font-black tracking-[0.25em] text-transparent bg-clip-text bg-gradient-to-b from-white via-slate-100 to-cyan-200 drop-shadow-[0_0_20px_rgba(56,189,248,0.5)]">
            THE SYSTEM
          </h1>
          <p className="text-xs tracking-[0.3em] font-cinzel font-semibold text-cyan-300 text-glow-cyan">
            REAL LIFE. LEVEL UP.
          </p>
        </div>

        {/* Enter Button */}
        <div className="pt-4">
          <button
            onClick={handleEnterSystem}
            className="w-full group relative py-3.5 px-6 rounded-2xl bg-gradient-to-r from-cyan-600/80 via-blue-600/80 to-indigo-600/80 hover:from-cyan-500 hover:to-indigo-500 border border-cyan-400/40 text-[#E3E1E9] font-cinzel font-bold text-sm tracking-wider shadow-[0_0_25px_rgba(6,182,212,0.4)] active:scale-[0.98] transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            <span>Enter the System</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {/* Motivational quote */}
        <p className="text-[11px] text-[#99907C]/80 italic font-serif tracking-wide pt-2">
          "Discipline today, freedom tomorrow."
        </p>
      </div>
    </div>
  );
};
